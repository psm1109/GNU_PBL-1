import { Test, TestingModule } from '@nestjs/testing';
import { DietService } from './diet.service';
import { SupabaseRest } from '../database/supabase-rest';

describe('DietService', () => {
  let service: DietService;
  const all = jest.fn();
  const request = jest.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DietService, { provide: SupabaseRest, useValue: { all, request } }],
    }).compile();

    service = module.get<DietService>(DietService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('includes the sort column in the food search RPC projection', async () => {
    all.mockResolvedValueOnce([{ id: 'food-1', name: '참치 김밥', nutrition: { 식품명: '참치 김밥' } }]);

    await expect(service.getFoodNutrition(' 참치 김밥 ')).resolves.toEqual([{ _id: 'food-1', 식품명: '참치 김밥' }]);
    expect(all).toHaveBeenCalledWith('rpc/search_foods', {
      p_name: '참치김밥', select: 'id,nutrition,name', order: 'name.desc,id',
    });
  });

  it('reads historical diet items and steps with the existing dashboard response shape', async () => {
    const date = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
    all.mockImplementation(async (table) => table === 'diet_items' ? [
      { id: 'old', date, nutrition: { 식품명: '토스트', 식품중량: '150' } },
      { id: 'new', date, nutrition: { 식품명: '우유', 에너지_kcal: 50 } },
    ] : [
      { id: 'catalog', nutrition: { 식품명: '토스트', 식품중량: '150', '에너지(kcal)': 200 } },
    ]);
    request.mockResolvedValue([{ date, steps: 0 }]);
    const result = await service.getDashboard('legacy-user');
    expect(result).toHaveLength(7);
    expect(result.at(-1)).toEqual({ date, steps: 0, calories: 350 });
    expect(result[0]).toMatchObject({ steps: null, calories: null });
  });
});
