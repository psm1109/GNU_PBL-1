const { createHash } = require('node:crypto');
const { MongoClient } = require('mongodb');
require('ts-node/register/transpile-only');
const { getSupabaseConfig, SupabaseRest } = require('../src/database/supabase-rest');

function text(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Invalid source field: ${field}`);
  return value;
}

function number(value, field) {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (!Number.isFinite(parsed)) throw new Error(`Invalid source field: ${field}`);
  return parsed;
}

function integer(value, field, minimum) {
  const parsed = number(value, field);
  if (!Number.isSafeInteger(parsed) || parsed < minimum) throw new Error(`Invalid source field: ${field}`);
  return parsed;
}

function dayRecord(document) {
  const date = text(document.date, 'date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date || date.startsWith('0000-')) {
    throw new Error('Invalid source field: date');
  }
  return { user_id: text(document.userId, 'userId'), date };
}

function nutritionOf({ _id, __v, ...nutrition }) {
  // MongoDB's embedded ObjectIds are stored separately as SQL identifiers.
  return nutrition;
}

function accountOf(document) {
  const password = text(document.password, 'password');
  if (!/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(password)) {
    throw new Error('An account has an unsupported password hash.');
  }
  return {
    user_id: text(document.userId, 'userId'),
    username: text(document.username, 'username'),
    email: text(document.email, 'email'),
    password_hash: password,
  };
}

function profileOf(document) {
  return {
    user_id: text(document.userId, 'userId'),
    height: number(document.height, 'height'),
    weight: number(document.weight, 'weight'),
    age: number(document.age, 'age'),
    gender: text(document.gender, 'gender'),
    activity_level: integer(document.activityLevel, 'activityLevel', 0),
    step_goal: integer(document.stepGoal ?? 6000, 'stepGoal', 1),
  };
}

function tokenOf(document) {
  const issuedAt = new Date(document.expiration);
  if (!/^[0-9a-f]{64}$/.test(document.token) || !Number.isFinite(issuedAt.getTime()) ||
      issuedAt.getTime() <= Date.now() - 180_000) return [];
  return [{
    email: text(document.email, 'email'),
    token_hash: document.token,
    issued_at: issuedAt.toISOString(),
    attempts: integer(document.attempts ?? 0, 'attempts', 0),
  }];
}

function itemsOf(document) {
  const day = dayRecord(document);
  return (document.diets ?? []).flatMap((meal, mealIndex) =>
    (meal.foods ?? []).map((food, foodIndex) => {
      const sourceId = String(food._id ?? '');
      const fallbackId = () => createHash('sha256')
        .update(JSON.stringify([String(document._id), mealIndex, foodIndex])).digest('hex').slice(0, 24);
      return {
        id: /^[0-9a-f]{24}$/i.test(sourceId) ? sourceId.toLowerCase() : fallbackId(),
        ...day,
        meal_type: text(meal.type, 'diets.type'),
        nutrition: nutritionOf(food),
      };
    }),
  );
}

async function copy(db, target, { source, table, key, rows }, dryRun) {
  let total = 0;
  let inserted = 0;
  let batch = [];
  async function flush() {
    if (!batch.length) return;
    if (!dryRun) {
      const records = await target.request(table, { on_conflict: key, select: key }, {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates,return=representation',
        body: batch,
      });
      inserted += records.length;
    }
    total += batch.length;
    batch = [];
  }
  try {
    for await (const document of db.collection(source).find().sort({ _id: 1 })) {
      for (const row of rows(document)) {
        batch.push(row);
        if (batch.length >= 100) await flush();
      }
    }
    await flush();
  } catch (error) {
    throw new Error(`${source} → ${table} failed after ${total} rows (${error.code || error.message}).`);
  }
  console.log(dryRun ? `${source} → ${table}: ${total} rows found` :
    `${source} → ${table}: ${total} processed, ${inserted} inserted, ${total - inserted} already present`);
}

async function migrate(db, target, dryRun) {
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  if (!collections.some(({ name }) => name === 'auths')) throw new Error('MongoDB source does not contain the auths collection.');
  const transfers = [
    { source: 'auths', table: 'app_users', key: 'user_id', rows: (record) => [accountOf(record)] },
    { source: 'userprofiles', table: 'user_profiles', key: 'user_id', rows: (record) => [profileOf(record)] },
    { source: 'foods', table: 'foods', key: 'id', rows: (record) => [{
      id: String(record._id), nutrition: nutritionOf(record),
    }] },
    { source: 'usersdailydiets', table: 'daily_diets', key: 'user_id,date', rows: (record) => [dayRecord(record)] },
    { source: 'usersdailydiets', table: 'diet_items', key: 'id', rows: itemsOf },
    { source: 'dailysteps', table: 'daily_steps', key: 'user_id,date', rows: (record) => [{
      ...dayRecord(record), steps: integer(record.steps, 'steps', 0),
    }] },
    { source: 'emailtokens', table: 'email_tokens', key: 'email', rows: tokenOf },
  ];
  for (const transfer of transfers) await copy(db, target, transfer, dryRun);
}

async function main() {
  const [mode, ...extra] = process.argv.slice(2);
  if (extra.length || ![undefined, '--apply'].includes(mode)) {
    throw new Error('Usage: npm run migrate:mongo [-- --apply]');
  }
  const dryRun = mode !== '--apply';
  if (!dryRun) getSupabaseConfig();
  const uri = process.env.MONGO_SOURCE_URI || 'mongodb://127.0.0.1:27017/PBL_DB';
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5_000, readPreference: 'primary' });
  try {
    await client.connect();
    await migrate(client.db(), new SupabaseRest(), dryRun);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    const message = String(error.name).startsWith('Mongo') ? `MongoDB source error (${error.name}).` : error.message;
    console.error(message);
    process.exitCode = 1;
  });
}

module.exports = { migrate };
