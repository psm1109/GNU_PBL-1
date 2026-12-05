import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { MailerService } from '@nestjs-modules/mailer';
import { JwtService } from '@nestjs/jwt';
import { SupabaseRest } from '../database/supabase-rest';

describe('AuthService', () => {
  let service: AuthService;
  const request = jest.fn();
  const signAsync = jest.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: SupabaseRest, useValue: { request } },
        { provide: MailerService, useValue: {} },
        { provide: JwtService, useValue: { signAsync } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('signs in with a copied bcrypt hash and keeps the old user ID as the JWT subject', async () => {
    const password = 'example-test-password';
    request.mockResolvedValue([{ user_id: 'legacy-user', password_hash: await service.hashPassword(password) }]);
    signAsync.mockResolvedValue('test-access-token');
    await expect(service.signIn('legacy-user', password)).resolves.toEqual({ access_token: 'test-access-token' });
    expect(signAsync).toHaveBeenCalledWith({ sub: 'legacy-user' });
  });
});
