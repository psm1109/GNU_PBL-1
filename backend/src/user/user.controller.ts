import { Controller, Post, Body, Get, Patch, Put, UseGuards, Request, ValidationPipe } from '@nestjs/common';
import { UserService } from './user.service';
import { UserProfileDto } from './dto/user-profile.dto';
import { UpdateStepGoalDto } from './dto/update-step-goal.dto';
import { AuthGuard } from '../auth/auth.guard';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  //유저 프로필 등록
  @Post('register')
  @UseGuards(AuthGuard)
  async createUserProfile(@Request() req, @Body(new ValidationPipe({ whitelist: true })) userProfileDto: UserProfileDto) {
    await this.userService.createUserProfile(req.user.sub, userProfileDto);
    return { saved: true };
  }

  //유저 프로필 정보 찾기
  @Get('profile')
  @UseGuards(AuthGuard)
  async getUserProfile(@Request() req) {
    const userId = req.user.sub;
    return this.userService.getUserProfile(userId);
  }

  @Put('profile')
  @UseGuards(AuthGuard)
  updateUserProfile(@Request() req, @Body(new ValidationPipe({ whitelist: true })) profile: UserProfileDto) {
    return this.userService.updateUserProfile(req.user.sub, profile);
  }

  @Get('step-goal')
  @UseGuards(AuthGuard)
  getStepGoal(@Request() req) {
    return this.userService.getStepGoal(req.user.sub);
  }

  @Patch('step-goal')
  @UseGuards(AuthGuard)
  updateStepGoal(@Request() req, @Body(new ValidationPipe({ whitelist: true })) { stepGoal }: UpdateStepGoalDto) {
    return this.userService.updateStepGoal(req.user.sub, stepGoal);
  }

  //유저 권장 칼로리
  @Get('recommend-calorie')
  @UseGuards(AuthGuard)
  async getRecommendCalorie(@Request() req) {
    const userId = req.user.sub;
    return this.userService.getRecommendCalorie(userId);
  }
}
