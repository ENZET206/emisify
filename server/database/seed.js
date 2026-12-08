// Mengisi data referensi: faktor emisi, rekomendasi, tantangan, dan reward. Memakai raw query (pg).
// Tidak membuat akun, riwayat, atau capaian apa pun: data pengguna hanya berasal dari pemakaian aplikasi.
const db = require('../src/config/db');
const { factors } = require('./data/factors');
const { recommendations, challenges, achievements } = require('./data/content');

// Insert, or update the existing row with the same key/slug (so the seed can be run again safely).
async function seedReference() {
  for (const f of factors) {
    await db.query(
      `INSERT INTO "EmissionFactor" (id, key, "activityType", name, "inputUnit", value, source, year, status, notes, "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (key) DO UPDATE SET "activityType" = EXCLUDED."activityType", name = EXCLUDED.name, "inputUnit" = EXCLUDED."inputUnit",
         value = EXCLUDED.value, source = EXCLUDED.source, year = EXCLUDED.year, status = EXCLUDED.status, notes = EXCLUDED.notes, "updatedAt" = NOW()`,
      [db.newId(), f.key, f.activityType, db.json(f.name), f.inputUnit, f.value, f.source, f.year ?? null, f.status, f.notes ?? null],
    );
  }
  for (const r of recommendations) {
    await db.query(
      `INSERT INTO "Recommendation" (id, slug, "activityType", content, "reductionKgPerMonth", image, icon, "sortOrder")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (slug) DO UPDATE SET "activityType" = EXCLUDED."activityType", content = EXCLUDED.content,
         "reductionKgPerMonth" = EXCLUDED."reductionKgPerMonth", image = EXCLUDED.image, icon = EXCLUDED.icon, "sortOrder" = EXCLUDED."sortOrder"`,
      [db.newId(), r.slug, r.activityType, db.json(r.content), r.reductionKgPerMonth, r.image ?? null, r.icon, r.sortOrder ?? 0],
    );
  }
  for (const ch of challenges) {
    await db.query(
      `INSERT INTO "GreenChallenge" (id, slug, "activityType", content, target, "periodDays", "rewardPoints", "reductionKgPerCheckin", icon, "sortOrder")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (slug) DO UPDATE SET "activityType" = EXCLUDED."activityType", content = EXCLUDED.content, target = EXCLUDED.target,
         "periodDays" = EXCLUDED."periodDays", "rewardPoints" = EXCLUDED."rewardPoints", "reductionKgPerCheckin" = EXCLUDED."reductionKgPerCheckin",
         icon = EXCLUDED.icon, "sortOrder" = EXCLUDED."sortOrder"`,
      [db.newId(), ch.slug, ch.activityType, db.json(ch.content), ch.target, ch.periodDays, ch.rewardPoints, ch.reductionKgPerCheckin, ch.icon, ch.sortOrder ?? 0],
    );
  }
  for (const a of achievements) {
    await db.query(
      `INSERT INTO "Achievement" (id, slug, content, rule, threshold, image, icon, "sortOrder")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (slug) DO UPDATE SET content = EXCLUDED.content, rule = EXCLUDED.rule, threshold = EXCLUDED.threshold,
         image = EXCLUDED.image, icon = EXCLUDED.icon, "sortOrder" = EXCLUDED."sortOrder"`,
      [db.newId(), a.slug, db.json(a.content), a.rule, a.threshold, a.image ?? null, a.icon, a.sortOrder ?? 0],
    );
  }
}

seedReference()
  .then(() => console.log('Seed completed.'))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => db.pool.end());
