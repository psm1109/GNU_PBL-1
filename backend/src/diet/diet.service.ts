import { BadRequestException, HttpException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { SupabaseRest } from '../database/supabase-rest';
import { Food } from './food';
import { DietDto } from './dto/Diet.dto';

type FoodRow = { id: string; nutrition: Food };
type DietRow = FoodRow & { date: string };
type StepRow = { date: string; steps: number };

const hour = 60 * 60 * 1000;
const day = 24 * hour;

function koreanDate() {
  return new Date(Date.now() + 9 * hour).toISOString().slice(0, 10);
}

function recentDates() {
  const today = Date.parse(koreanDate());
  return Array.from({ length: 7 }, (_, index) => new Date(today - (6 - index) * day).toISOString().slice(0, 10));
}

function foodCalories(food: Food) {
  const energy = food.에너지_kcal ?? food['에너지(kcal)'];
  const calories = Number(energy);
  if (energy == null || String(energy).trim() === '' || !Number.isFinite(calories) || calories < 0) return null;

  const weight = Number.parseFloat(String(food.식품중량));
  const referenceWeight = Number.parseFloat(String(food.영양성분함량기준량));
  const basis = referenceWeight > 0 ? referenceWeight : 100;
  return weight > 0 ? (calories * weight) / basis : calories;
}

@Injectable()
export class DietService {
  constructor(private database: SupabaseRest) {}

  async getDashboard(userId: string) {
    const dates = recentDates();
    const filter = { user_id: `eq.${userId}`, and: `(date.gte.${dates[0]},date.lte.${dates[6]})` };
    const [diets, steps] = await Promise.all([
      this.database.all<DietRow>('diet_items', { ...filter, select: 'id,date,nutrition', order: 'date,position,id' }),
      this.database.request<StepRow[]>('daily_steps', { ...filter, select: 'date,steps' }),
    ]);

    const caloriesByDate = new Map<string, number>();
    for (const entry of await this.withCalories(diets)) {
      if (entry.calories !== null) {
        caloriesByDate.set(entry.date, (caloriesByDate.get(entry.date) ?? 0) + entry.calories);
      }
    }

    const stepsByDate = new Map(steps.map(({ date, steps }) => [date, steps]));
    return dates.map((date) => ({
      date,
      steps: stepsByDate.get(date) ?? null,
      calories: caloriesByDate.has(date) ? Math.round(caloriesByDate.get(date)) : null,
    }));
  }

  async saveSteps(userId: string, date: string, steps: number) {
    const validDates = recentDates();
    if (!validDates.includes(date) || !Number.isSafeInteger(steps) || steps < 0) {
      throw new BadRequestException('최근 7일 중 날짜를 선택하고 걸음 수를 0 이상의 정수로 입력해 주세요.');
    }

    await this.database.request('daily_steps', { on_conflict: 'user_id,date' }, {
      method: 'POST', body: { user_id: userId, date, steps }, prefer: 'resolution=merge-duplicates',
    });
    return { date, steps };
  }

  async getFoodNutrition(foodName: string) {
    const cleanedFoodName = foodName.replace(/\s+/g, '');
    if (!cleanedFoodName || cleanedFoodName.length > 100) throw new BadRequestException('검색어는 1~100자로 입력해 주세요.');
    // PostgREST orders RPC results after projecting the selected columns.
    const foods = await this.database.all<FoodRow>('rpc/search_foods', {
      p_name: cleanedFoodName, select: 'id,nutrition,name', order: 'name.desc,id',
    });
    if (foods.length === 0) {
      throw new HttpException(`"${foodName}"의 검색 결과가 없습니다.`, 404);
    }
    return foods.map(({ id, nutrition }) => ({ ...nutrition, _id: id }));
  }

  private convertKeys(data: Food) {
    const keyMap = {
      '나트륨(mg)': '나트륨_mg',
      '단백질(g)': '단백질_g',
      '당류(g)': '당류_g',
      '에너지(kcal)': '에너지_kcal',
      에너지_kcal: '에너지_kcal',
      '지방(g)': '지방_g',
      '콜레스테롤(mg)': '콜레스테롤_mg',
      '탄수화물(g)': '탄수화물_g',
      '포화지방산(g)': '포화지방산_g',
      '트랜스지방산(g)': '트랜스지방산_g',
      나트륨_mg: '나트륨_mg',
      단백질_g: '단백질_g',
      당류_g: '당류_g',
      지방_g: '지방_g',
      콜레스테롤_mg: '콜레스테롤_mg',
      탄수화물_g: '탄수화물_g',
      포화지방산_g: '포화지방산_g',
      트랜스지방산_g: '트랜스지방산_g',
      식품명: '식품명',
      영양성분함량기준량: '영양성분함량기준량',
      식품중량: '식품중량',
      업체명: '업체명',
    };
    const entries = Object.entries(keyMap).flatMap(([from, to]) =>
      Object.prototype.hasOwnProperty.call(data, from) ? [[to, data[from]]] : [],
    );
    return Object.fromEntries(entries);
  }

  async saveDiet(userId: string, dietDto: DietDto) {
    if (typeof dietDto?.type !== 'string' || !dietDto.type.trim() || !Array.isArray(dietDto.foods) ||
        dietDto.foods.some((food) => typeof food?.식품명 !== 'string' || !food.식품명.trim())) {
      throw new BadRequestException('식사 유형과 식품 목록을 확인해 주세요.');
    }
    await this.database.rpc('append_diet_items', {
      p_user_id: userId, p_date: koreanDate(),
      p_items: dietDto.foods.map((food) => ({
        id: randomBytes(12).toString('hex'), meal_type: dietDto.type, nutrition: this.convertKeys(food),
      })),
    });
    return { message: '식단이 업데이트되었습니다.' };
  }

  async getDietByType(userId: string, type: string) {
    const rows = await this.database.all<FoodRow>('diet_items', {
      user_id: `eq.${userId}`, date: `eq.${koreanDate()}`, meal_type: `eq.${type}`,
      select: 'id,nutrition', order: 'position,id',
    });
    const records = await this.withCalories(rows);
    return records.map(({ id, nutrition, calories }) => ({ ...nutrition, _id: id, calories }));
  }

  private async withCalories<T extends FoodRow>(rows: T[]) {
    const records = rows.map((row) => ({ ...row, calories: foodCalories(row.nutrition) }));
    const missing = records.filter(({ nutrition, calories }) => calories === null && nutrition.식품명);
    if (missing.length === 0) return records;

    const names = [...new Set(missing.map(({ nutrition }) => nutrition.식품명))];
    const catalog: Food[] = [];
    for (let offset = 0; offset < names.length; offset += 10) {
      const group = names.slice(offset, offset + 10).map((name) => JSON.stringify(name)).join(',');
      const matches = await this.database.all<FoodRow>('foods', {
        name: `in.(${group})`, select: 'id,nutrition', order: 'id',
      });
      catalog.push(...matches.map(({ nutrition }) => nutrition));
    }
    for (const record of missing) {
      const food = record.nutrition;
      const matches = catalog.filter(
        (item) =>
          item.식품명 === food.식품명 &&
          (!food.업체명 || item.업체명 === food.업체명) &&
          (!food.식품중량 || item.식품중량 === food.식품중량) &&
          (!food.영양성분함량기준량 || item.영양성분함량기준량 === food.영양성분함량기준량),
      );
      const calorieValues = matches.map(foodCalories);
      if (new Set(calorieValues).size === 1) record.calories = calorieValues[0];
    }
    return records;
  }

  async removeFood(userId: string, type: string, foodId: string) {
    if (!/^[0-9a-f]{24}$/i.test(foodId)) {
      throw new BadRequestException('올바른 식품 ID가 필요합니다.');
    }

    await this.database.request('diet_items', {
      id: `eq.${foodId.toLowerCase()}`, user_id: `eq.${userId}`,
      date: `eq.${koreanDate()}`, meal_type: `eq.${type}`,
    }, { method: 'DELETE' });
  }
}
