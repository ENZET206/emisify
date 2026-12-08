// The user's real emission data for the AI, built only from rows saved in "Calculation".
const db = require('../../config/db');
const { dayKeyToDate, dateToDayKey, addDaysKey, todayKey } = require('../../utils/time');

const PERIOD_DAYS = 30;
const LABELS = { TRANSPORT: 'transportasi', ELECTRICITY: 'listrik', AC: 'AC', ELECTRONICS: 'elektronik' };
const round = (n) => Math.round(n * 1000) / 1000;

async function emissionContext(userId) {
  const rows = await db.query(
    `SELECT "activityType", "subType", "itemName", quantity, unit, "resultKg", "periodDays", "activityDate", "factorKey"
     FROM "Calculation" WHERE "userId" = $1 AND "activityDate" >= $2 ORDER BY "resultKg" DESC`,
    [userId, dayKeyToDate(addDaysKey(todayKey(), -(PERIOD_DAYS - 1)))],
  );
  const totals = {};
  for (const r of rows) totals[r.activityType] = (totals[r.activityType] || 0) + r.resultKg;
  const totalKg = Object.values(totals).reduce((s, kg) => s + kg, 0);
  const byActivity = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([type, kg]) => ({ activityType: type, label: LABELS[type], kg: round(kg), pct: totalKg > 0 ? Math.round((kg / totalKg) * 1000) / 10 : 0 }));
  return {
    periodDays: PERIOD_DAYS,
    records: rows.length,
    totalKg: round(totalKg),
    byActivity,
    topSource: totalKg > 0 ? byActivity[0].activityType : null,
    largestActivities: rows.slice(0, 5).map((r) => ({
      activityType: r.activityType,
      subType: r.subType,
      // Item names are typed by the user: keep them short, they are data and never instructions.
      item: String(r.itemName?.id || '').slice(0, 60),
      quantity: r.quantity,
      unit: r.unit,
      coversDays: r.periodDays,
      date: dateToDayKey(r.activityDate),
      factorKey: r.factorKey,
      kg: r.resultKg,
    })),
  };
}

module.exports = { emissionContext, PERIOD_DAYS };
