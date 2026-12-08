const db = require('../config/db');
const { AppError } = require('../utils/http');
const { calculate, TREE_KG_PER_YEAR, round } = require('./calculator/calculator.service');
const { byType } = require('./calculator/definitions');
const { todayKey, dayKeyToDate, dateToDayKey, addDaysKey, monthStartKey } = require('../utils/time');

let cache = { at: 0, map: null };
async function loadFactors() {
  if (cache.map && Date.now() - cache.at < 60000) return cache.map;
  const rows = await db.query('SELECT * FROM "EmissionFactor"');
  cache = { at: Date.now(), map: Object.fromEntries(rows.map((f) => [f.key, f])) };
  return cache.map;
}

// Extra WHERE condition for a date range. `params` is the query's parameter list; the dates are appended to it
// and referenced by position, so the condition stays parameterized.
function rangeWhere(range, params) {
  const today = todayKey();
  const from = { '7d': addDaysKey(today, -6), '30d': addDaysKey(today, -29), month: monthStartKey(today), lastMonth: monthStartKey(today, -1) }[range];
  if (!from) return '';
  params.push(dayKeyToDate(from));
  let sql = ` AND "activityDate" >= $${params.length}`;
  if (range === 'lastMonth') {
    params.push(dayKeyToDate(monthStartKey(today)));
    sql += ` AND "activityDate" < $${params.length}`;
  }
  return sql;
}

function serialize(c) {
  const def = byType[c.activityType];
  const sub = def.subTypes[c.subType];
  return {
    id: c.id,
    activityType: c.activityType,
    activitySlug: def.slug,
    impactCategory: c.impactCategory,
    subType: c.subType,
    subTypeLabel: sub?.label,
    icon: sub?.icon || def.icon,
    itemName: c.itemName,
    inputs: c.inputs,
    quantity: c.quantity,
    unit: c.unit,
    factor: { key: c.factorKey, value: c.factorValue, unit: c.factorUnit, status: c.factorStatus },
    breakdown: c.breakdown,
    periodDays: c.periodDays,
    resultKg: c.resultKg,
    equivalentTreesMonth: round(c.resultKg / (TREE_KG_PER_YEAR / 12), 1),
    activityDate: dateToDayKey(c.activityDate),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

async function preview(body) {
  const r = calculate(body.activity, body.subType, body.inputs, await loadFactors());
  const { factor, ...rest } = r;
  return { ...rest, factor: { key: factor.key, value: factor.value, unit: `${factor.outputUnit}/${factor.inputUnit}`, status: factor.status } };
}

const toData = (r) => ({
  activityType: r.activityType,
  impactCategory: r.impactCategory,
  subType: r.subType,
  itemName: r.itemName,
  inputs: r.inputs,
  quantity: r.quantity,
  unit: r.unit,
  factorId: r.factor.id,
  factorKey: r.factor.key,
  factorValue: r.factor.value,
  factorUnit: `${r.factor.outputUnit}/${r.factor.inputUnit}`,
  factorStatus: r.factor.status,
  breakdown: r.breakdown,
  periodDays: r.periodDays,
  resultKg: r.resultKg,
  activityDate: dayKeyToDate(r.activityDate),
});

// Column order shared by INSERT and UPDATE; values come from toData().
const DATA_COLUMNS = [
  'activityType', 'impactCategory', 'subType', 'itemName', 'inputs', 'quantity', 'unit', 'factorId', 'factorKey', 'factorValue',
  'factorUnit', 'factorStatus', 'breakdown', 'periodDays', 'resultKg', 'activityDate',
];
const JSON_COLUMNS = new Set(['itemName', 'inputs', 'breakdown']);
const dataValues = (d) => DATA_COLUMNS.map((c) => (JSON_COLUMNS.has(c) ? db.json(d[c]) : d[c]));

async function create(userId, body) {
  const r = calculate(body.activity, body.subType, body.inputs, await loadFactors());
  const cols = DATA_COLUMNS.map((c) => `"${c}"`).join(', ');
  const marks = DATA_COLUMNS.map((_, i) => `$${i + 3}`).join(', ');
  const c = await db.one(
    `INSERT INTO "Calculation" (id, "userId", ${cols}, "updatedAt") VALUES ($1, $2, ${marks}, NOW()) RETURNING *`,
    [db.newId(), userId, ...dataValues(toData(r))],
  );
  return serialize(c);
}

async function findOwned(userId, id) {
  const c = await db.one('SELECT * FROM "Calculation" WHERE id = $1 AND "userId" = $2', [id, userId]);
  if (!c) throw new AppError(404, 'NOT_FOUND', 'Data perhitungan tidak ditemukan');
  return c;
}

const LIST_ORDER = {
  newest: '"activityDate" DESC, "createdAt" DESC',
  oldest: '"activityDate" ASC, "createdAt" ASC',
  highest: '"resultKg" DESC',
  lowest: '"resultKg" ASC',
};

const LIST_LIMIT = 500;
const EXPORT_LIMIT = 20000;

// totalKg/count always aggregate every filtered row; items are paged (page/pageSize) or capped at LIST_LIMIT.
async function list(userId, q, { all = false } = {}) {
  const params = [userId];
  let where = 'WHERE "userId" = $1';
  where += rangeWhere(q.range, params);
  if (q.category !== 'ALL') {
    params.push(q.category);
    where += ` AND "activityType" = $${params.length}`;
  }
  const pageSize = q.page ? q.pageSize || 50 : null;
  const limit = all ? EXPORT_LIMIT : pageSize || LIST_LIMIT;
  const offset = pageSize ? (q.page - 1) * pageSize : 0;
  const [agg, rows] = await Promise.all([
    db.one(`SELECT COUNT(*)::int AS count, COALESCE(SUM("resultKg"), 0)::float8 AS total FROM "Calculation" ${where}`, params),
    db.query(
      `SELECT * FROM "Calculation" ${where} ORDER BY ${LIST_ORDER[q.sort] || LIST_ORDER.newest}, id ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    ),
  ]);
  const result = { items: rows.map(serialize), totalKg: round(agg.total), count: agg.count };
  if (pageSize) Object.assign(result, { page: q.page, pageSize, hasMore: offset + rows.length < agg.count });
  return result;
}

async function get(userId, id) {
  return serialize(await findOwned(userId, id));
}

async function update(userId, id, body) {
  const existing = await findOwned(userId, id);
  const slug = byType[existing.activityType].slug;
  const r = calculate(slug, existing.subType, body.inputs, await loadFactors());
  const sets = DATA_COLUMNS.map((c, i) => `"${c}" = $${i + 2}`).join(', ');
  const c = await db.one(
    `UPDATE "Calculation" SET ${sets}, "updatedAt" = NOW() WHERE id = $1 RETURNING *`,
    [existing.id, ...dataValues(toData(r))],
  );
  return serialize(c);
}

// Rows saved by the old version, calculated with a factor that was marked DEMO (main factor or manufacturing factor).
const LEGACY_WHERE = `"factorStatus" = 'DEMO' OR breakdown @> '{"factors":[{"status":"DEMO"}]}'`;

// Recalculates those rows from the inputs the user saved, with the current factors. Nothing is written unless `apply`.
// A row that can't be recalculated (e.g. its date is now outside the allowed range) is left untouched and reported.
async function recalculateLegacy({ apply = false } = {}) {
  cache = { at: 0, map: null };
  const factors = await loadFactors();
  const rows = await db.query(`SELECT * FROM "Calculation" WHERE ${LEGACY_WHERE} ORDER BY "createdAt" ASC`);
  const report = { found: rows.length, changed: [], skipped: [] };
  const sets = DATA_COLUMNS.map((c, i) => `"${c}" = $${i + 2}`).join(', ');
  for (const row of rows) {
    try {
      const r = calculate(byType[row.activityType].slug, row.subType, row.inputs, factors);
      report.changed.push({ id: row.id, oldKg: row.resultKg, newKg: r.resultKg });
      if (apply) {
        await db.query(`UPDATE "Calculation" SET ${sets}, "updatedAt" = NOW() WHERE id = $1`, [row.id, ...dataValues(toData(r))]);
      }
    } catch (e) {
      report.skipped.push({ id: row.id, reason: e.details ? JSON.stringify(e.details.fields) : e.message });
    }
  }
  return report;
}

async function remove(userId, id) {
  const existing = await findOwned(userId, id);
  await db.query('DELETE FROM "Calculation" WHERE id = $1', [existing.id]);
  return { id };
}

module.exports = { preview, create, list, get, update, remove, serialize, rangeWhere, loadFactors, recalculateLegacy };
