const { randomBytes, randomInt } = require('node:crypto');
require('ts-node/register/transpile-only');
const { SupabaseRest } = require('../src/database/supabase-rest');

const dayMs = 86_400_000;
const meals = [
  { type: '아침', foods: ['오트밀과 플레인 요거트', '계란과 토스트'], calories: [330, 520] },
  { type: '점심', foods: ['닭고기 덮밥', '소고기 비빔밥'], calories: [520, 850] },
  { type: '저녁', foods: ['현미밥과 두부구이', '연어와 감자구이'], calories: [500, 820] },
  { type: '기타', foods: ['과일과 요거트', '견과류와 우유'], calories: [110, 320] },
];

async function seedDashboard(db, userId, now = Date.now()) {
  const accounts = await db.request('app_users', { user_id: `eq.${userId}`, select: 'user_id', limit: '1' });
  if (!accounts.length) throw new Error('로그인 아이디에 해당하는 계정을 찾을 수 없습니다.');

  const today = new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
  const cutoff = Date.parse(today);
  let stepDays = 0;
  let dietDays = 0;
  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const date = new Date(cutoff - daysAgo * dayMs).toISOString().slice(0, 10);
    const items = meals.map(({ type, foods, calories: [minimum, maximum] }) => ({
      id: randomBytes(12).toString('hex'),
      meal_type: type,
      nutrition: { 식품명: foods[randomInt(foods.length)], 에너지_kcal: randomInt(minimum, maximum + 1) },
    }));
    const added = await db.rpc('append_diet_items', {
      p_user_id: userId, p_date: date, p_items: items, p_only_if_missing: true,
    });
    dietDays += Number(added);
    const steps = await db.request('daily_steps', { on_conflict: 'user_id,date', select: 'date' }, {
      method: 'POST',
      body: { user_id: userId, date, steps: randomInt(3200, 11501) },
      prefer: 'resolution=ignore-duplicates,return=representation',
    });
    stepDays += steps.length;
  }
  return { dietDays, stepDays };
}

async function main() {
  const [userId, ...extra] = process.argv.slice(2);
  if (!userId || extra.length) throw new Error('사용법: npm run seed:dashboard -- <로그인아이디>');
  const { dietDays, stepDays } = await seedDashboard(new SupabaseRest(), userId);
  console.log(`최근 7일 기록 추가 완료 · 식단 ${dietDays}일 · 걸음 수 ${stepDays}일`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedDashboard };
