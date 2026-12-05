import { IsInt, Max, Min } from 'class-validator';

export class UpdateStepGoalDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  stepGoal: number;
}
