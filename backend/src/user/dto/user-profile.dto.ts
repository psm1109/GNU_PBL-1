import { IsIn, IsInt, IsPositive, Max, Min } from 'class-validator';

//유저 프로필 등록 dto
export class UserProfileDto {
  @IsPositive()
  height: number;

  @IsPositive()
  weight: number;

  @IsIn(['male', 'female'])
  gender: string; //male, female

  @IsInt()
  @Min(0)
  age: number;

  @IsInt()
  @Min(0)
  @Max(4)
  activityLevel: number;
}
