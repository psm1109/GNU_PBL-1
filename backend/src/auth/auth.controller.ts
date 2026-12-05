import { Controller, Get, Param, Post, Body, Res, ValidationPipe } from '@nestjs/common';
import { IsEmail, Matches } from 'class-validator';
import { AuthService } from './auth.service';
import { CreateAuthDto } from './dto/create-auth.dto';
import { SignInDto } from './dto/sign-in.dto';
import { Response } from 'express';

const validateBody = new ValidationPipe({ whitelist: true });

class EmailDto {
  @IsEmail()
  email: string;
}

class VerifyEmailDto extends EmailDto {
  @Matches(/^\d{6}$/)
  token: string;
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  //유저 조회
  @Get(':id')
  async getUserId(@Param('id') id: string) {
    return this.authService.getUserId(id);
  }

  //이메일 전송
  @Post('send-token')
  async sendEmailToken(@Body(validateBody) body: EmailDto) {
    return this.authService.sendToken(body.email);
  }
  //이메일 인증 토큰 검증
  @Post('verify-token')
  async verifyToken(@Body(validateBody) body: VerifyEmailDto) {
    const { email, token } = body;
    return this.authService.verifyToken(email, token);
  }

  //회원가입
  @Post('register')
  createAuth(@Body(validateBody) createAuthDto: CreateAuthDto) {
    return this.authService.createAuth(createAuthDto);
  }

  //로그인
  @Post('login')
  async signIn(@Body(validateBody) signInDto: SignInDto, @Res() res: Response) {
    const jwt = await this.authService.signIn(signInDto.userId, signInDto.password);
    res.setHeader('Authorization', 'Bearer ' + jwt.access_token);
    return res.json(jwt);
  }
}
