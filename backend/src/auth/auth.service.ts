import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHmac, randomInt } from 'node:crypto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { MailerService } from '@nestjs-modules/mailer';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { getJwtSecret } from './auth.constants';
import { SupabaseError, SupabaseRest } from '../database/supabase-rest';

function digestCode(email: string, token: string): string {
  return createHmac('sha256', getJwtSecret()).update(JSON.stringify(['email-verification', email, token])).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private database: SupabaseRest,
    private mailerService: MailerService,
    private jwtService: JwtService,
  ) {}

  async getUserId(id: string) {
    const users = await this.database.request<unknown[]>('app_users', { user_id: `eq.${id}`, select: 'user_id', limit: '1' });
    if (!users.length) {
      throw new NotFoundException('존재하지 않는 아이디입니다.');
    }
    return { available: false };
  }

  async hashPassword(password: string) {
    return bcrypt.hash(password, 10);
  }

  async sendToken(email: string) {
    const users = await this.database.request<unknown[]>('app_users', { email: `eq.${email}`, select: 'user_id', limit: '1' });
    if (users.length) {
      throw new BadRequestException('이미 등록된 이메일입니다.');
    }

    const token = String(randomInt(1_000_000)).padStart(6, '0');
    const tokenHash = digestCode(email, token);
    const issued = await this.database.rpc<boolean>('issue_email_token', { p_email: email, p_hash: tokenHash });
    if (!issued) {
      throw new HttpException('1분 뒤에 인증번호를 다시 요청해 주세요.', HttpStatus.TOO_MANY_REQUESTS);
    }

    try {
      await this.mailerService.sendMail({
        to: email,
        subject: '이메일 인증번호',
        text: `인증번호는 ${token}입니다. 3분 동안 사용할 수 있습니다.`,
      });
    } catch {
      await this.database.request('email_tokens', { email: `eq.${email}`, token_hash: `eq.${tokenHash}` }, { method: 'DELETE' });
      throw new ServiceUnavailableException('인증번호를 전송하지 못했습니다. 다시 시도해 주세요.');
    }

    return { sent: true };
  }

  private async checkToken(email: string, token: string, account?: Record<string, string>) {
    const verified = await this.database.rpc<boolean>('check_email_token', {
      p_email: email,
      p_hash: digestCode(email, token),
      ...account,
    });
    if (!verified) {
      throw new BadRequestException('인증번호가 일치하지 않거나 만료됐습니다. 필요한 경우 다시 발급해 주세요.');
    }
  }

  async verifyToken(email: string, token: string) {
    await this.checkToken(email, token);
    return { verified: true };
  }

  async createAuth({ username, userId, password, email, token }: CreateAuthDto) {
    const [matchingIds, matchingEmails] = await Promise.all([
      this.database.request<unknown[]>('app_users', { user_id: `eq.${userId}`, select: 'user_id' }),
      this.database.request<unknown[]>('app_users', { email: `eq.${email}`, select: 'user_id' }),
    ]);
    if (matchingIds.length || matchingEmails.length) {
      throw new ConflictException('이미 등록된 아이디 또는 이메일입니다.');
    }
    const passwordHash = await this.hashPassword(password);
    try {
      await this.checkToken(email, token, { p_user_id: userId, p_username: username, p_password_hash: passwordHash });
    } catch (error) {
      if (error instanceof SupabaseError && error.code === '23505') {
        throw new ConflictException('이미 등록된 아이디 또는 이메일입니다.');
      }
      throw error;
    }
    return { created: true };
  }
  async signIn(userId: string, pass: string): Promise<{ access_token: string }> {
    const [user] = await this.database.request<{ user_id: string; password_hash: string }[]>('app_users', {
      user_id: `eq.${userId}`, select: 'user_id,password_hash', limit: '1',
    });

    if (!user || !(await bcrypt.compare(pass, user.password_hash))) {
      throw new UnauthorizedException('아이디 또는 비밀번호가 잘못 되었습니다. 아이디와 비밀번호를 정확히 입력해 주세요.');
    }
    const payload = { sub: user.user_id };
    return {
      access_token: await this.jwtService.signAsync(payload),
    };
  }
}
