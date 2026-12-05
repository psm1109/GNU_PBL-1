import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { UserProfileDto } from './dto/user-profile.dto';
import { SupabaseError, SupabaseRest } from '../database/supabase-rest';

type UserProfile = UserProfileDto & { userId: string };
const profileColumns = 'userId:user_id,height,weight,gender,age,activityLevel:activity_level';

@Injectable()
export class UserService {
  constructor(private database: SupabaseRest) {}

  //유저 개인 정보 User/userprofile에 저장
  async createUserProfile(userId: string, { height, weight, gender, age, activityLevel }: UserProfileDto) {
    try {
      await this.database.request('user_profiles', {}, {
        method: 'POST',
        body: { user_id: userId, height, weight, gender, age, activity_level: activityLevel },
      });
    } catch (error) {
      if (error instanceof SupabaseError && error.code === '23505') throw new ConflictException('이미 등록된 프로필입니다.');
      throw error;
    }
  }

  //유저 정보 찾기
  async getUserProfile(id: string) {
    const [profile] = await this.database.request<UserProfile[]>('user_profiles', {
      user_id: `eq.${id}`, select: profileColumns,
    });
    if (!profile) throw new NotFoundException('프로필이 존재하지 않습니다.');
    return profile;
  }

  async updateUserProfile(userId: string, { height, weight, gender, age, activityLevel }: UserProfileDto) {
    const [profile] = await this.database.request<UserProfile[]>('user_profiles', {
      user_id: `eq.${userId}`, select: profileColumns,
    }, {
      method: 'PATCH',
      body: { height, weight, gender, age, activity_level: activityLevel },
      prefer: 'return=representation',
    });
    if (!profile) throw new NotFoundException('프로필이 존재하지 않습니다.');
    return profile;
  }

  async getStepGoal(userId: string) {
    const [profile] = await this.database.request<{ stepGoal: number }[]>('user_profiles', {
      user_id: `eq.${userId}`, select: 'stepGoal:step_goal',
    });
    if (!profile) throw new NotFoundException('프로필이 존재하지 않습니다.');
    return profile;
  }

  async updateStepGoal(userId: string, stepGoal: number) {
    const [profile] = await this.database.request<{ stepGoal: number }[]>('user_profiles', {
      user_id: `eq.${userId}`, select: 'stepGoal:step_goal',
    }, { method: 'PATCH', body: { step_goal: stepGoal }, prefer: 'return=representation' });
    if (!profile) throw new NotFoundException('프로필이 존재하지 않습니다.');
    return profile;
  }

  async getRecommendCalorie(id: string) {
    const user = await this.getUserProfile(id);
    const BMR =
      user.gender === 'male'
        ? 88.362 + 13.397 * user.weight + 4.799 * user.height - 5.677 * user.age
        : 447.593 + 9.247 * user.weight + 3.098 * user.height - 4.33 * user.age;

    let recommendCalorie;
    switch (user.activityLevel) {
      case 0:
        recommendCalorie = BMR * 1.2;
        break;
      case 1:
        recommendCalorie = BMR * 1.375;
        break;
      case 2:
        recommendCalorie = BMR * 1.55;
        break;
      case 3:
        recommendCalorie = BMR * 1.725;
        break;
      case 4:
        recommendCalorie = BMR * 1.9;
        break;
    }
    return Math.round(recommendCalorie);
  }
}
