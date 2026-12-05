import { Controller, Delete, Get, HttpCode, Param, UseGuards, Post, Put, Body, Request } from '@nestjs/common';
import { DietService } from './diet.service';
import { AuthGuard } from '../auth/auth.guard';
//

@Controller('diet')
export class DietController {
  constructor(private dietService: DietService) {}

  @UseGuards(AuthGuard)
  @Get('dashboard/summary')
  getDashboard(@Request() req) {
    return this.dietService.getDashboard(req.user.sub);
  }

  @UseGuards(AuthGuard)
  @Put('dashboard/steps')
  saveSteps(@Body() body: { date?: string; steps?: number }, @Request() req) {
    return this.dietService.saveSteps(req.user.sub, body?.date, body?.steps);
  }

  //음식 검색
  @UseGuards(AuthGuard)
  @Get(':food')
  async getFoodNutrition(@Param('food') foodName: string) {
    return this.dietService.getFoodNutrition(foodName);
  }

  //식단 추가
  @UseGuards(AuthGuard)
  @Post('save')
  async saveDiet(@Body() DietDto, @Request() req) {
    const userId = req.user.sub;
    return this.dietService.saveDiet(userId, DietDto);
  }

  //main페이지 항목 불러오기
  @UseGuards(AuthGuard)
  @Get('type/:type')
  async getDietByType(@Param('type') type: string, @Request() req) {
    const userId = req.user.sub;

    return this.dietService.getDietByType(userId, type);
  }

  @UseGuards(AuthGuard)
  @Delete('type/:type/foods/:foodId')
  @HttpCode(204)
  async removeFood(@Param('type') type: string, @Param('foodId') foodId: string, @Request() req) {
    await this.dietService.removeFood(req.user.sub, type, foodId);
  }
}
