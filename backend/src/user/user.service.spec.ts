import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service';
import { SupabaseRest } from '../database/supabase-rest';

describe('UserService', () => {
  let service: UserService;
  const request = jest.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UserService, { provide: SupabaseRest, useValue: { request } }],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('updates only the current account’s editable profile fields', async () => {
    const profile = { height: 173.5, weight: 66.4, gender: 'male', age: 24, activityLevel: 0 };
    const updated = { userId: 'current-user', ...profile };
    request.mockResolvedValueOnce([updated]);

    await expect(service.updateUserProfile(updated.userId, profile)).resolves.toEqual(updated);
    expect(request).toHaveBeenCalledWith(
      'user_profiles',
      { user_id: 'eq.current-user', select: 'userId:user_id,height,weight,gender,age,activityLevel:activity_level' },
      { method: 'PATCH', prefer: 'return=representation', body: { height: 173.5, weight: 66.4, gender: 'male', age: 24, activity_level: 0 } },
    );
  });
});
