const db = require('../config/db');
const env = require('../config/env');
const { AppError } = require('../utils/http');
const { evaluateAchievements } = require('./progress.service');

const DAY = 86400000;

function shape(c, uc, now = Date.now()) {
  let state = 'NOT_JOINED';
  let endsAt = null;
  let nextCheckinAt = null;
  if (uc) {
    endsAt = new Date(new Date(uc.joinedAt).getTime() + c.periodDays * DAY);
    if (uc.status === 'COMPLETED') state = 'COMPLETED';
    else if (now > endsAt.getTime()) state = 'EXPIRED';
    else state = 'JOINED';
    if (state === 'JOINED' && uc.lastCheckinAt) {
      const next = new Date(uc.lastCheckinAt).getTime() + env.challengeCooldownHours * 3600000;
      if (next > now) nextCheckinAt = new Date(next);
    }
  }
  return {
    id: c.id, slug: c.slug, activityType: c.activityType, content: c.content, target: c.target, periodDays: c.periodDays,
    rewardPoints: c.rewardPoints, reductionKgPerCheckin: c.reductionKgPerCheckin, icon: c.icon,
    state, progress: uc?.progress || 0, joinedAt: uc?.joinedAt || null, completedAt: uc?.completedAt || null, endsAt, nextCheckinAt,
  };
}

async function list(userId) {
  const [all, mine] = await Promise.all([
    db.query('SELECT * FROM "GreenChallenge" WHERE active = TRUE ORDER BY "sortOrder" ASC'),
    db.query('SELECT * FROM "UserChallenge" WHERE "userId" = $1', [userId]),
  ]);
  const byId = Object.fromEntries(mine.map((m) => [m.challengeId, m]));
  return all.map((c) => shape(c, byId[c.id]));
}

async function load(userId, id) {
  const c = await db.one('SELECT * FROM "GreenChallenge" WHERE id = $1 AND active = TRUE', [id]);
  if (!c) throw new AppError(404, 'NOT_FOUND', 'Tantangan tidak ditemukan');
  const uc = await db.one('SELECT * FROM "UserChallenge" WHERE "userId" = $1 AND "challengeId" = $2', [userId, id]);
  return { c, uc };
}

async function join(userId, id) {
  const { c, uc } = await load(userId, id);
  const s = uc && shape(c, uc);
  if (s?.state === 'COMPLETED') throw new AppError(409, 'ALREADY_COMPLETED', 'Tantangan ini sudah kamu selesaikan');
  if (s?.state === 'JOINED') throw new AppError(409, 'ALREADY_JOINED', 'Kamu sudah mengikuti tantangan ini');
  // Insert, or restart the existing row (e.g. after it expired): progress 0, joined now.
  const saved = await db.one(
    `INSERT INTO "UserChallenge" (id, "userId", "challengeId", progress, status, "joinedAt", "lastCheckinAt", "completedAt")
     VALUES ($1, $2, $3, 0, 'JOINED', $4, NULL, NULL)
     ON CONFLICT ("userId", "challengeId") DO UPDATE
       SET progress = 0, status = 'JOINED', "joinedAt" = EXCLUDED."joinedAt", "lastCheckinAt" = NULL, "completedAt" = NULL
     RETURNING *`,
    [db.newId(), userId, id, new Date()],
  );
  return shape(c, saved);
}

// One check-in per cooldown window; completion happens only when progress reaches the target.
// The UPDATE re-checks every rule in its WHERE clause, so concurrent requests can't bypass the cooldown or double-count.
async function checkin(userId, id) {
  const { c, uc } = await load(userId, id);
  if (!uc) throw new AppError(409, 'NOT_JOINED', 'Ikuti tantangan ini terlebih dahulu');
  const assertCanCheckin = (row) => {
    const s = shape(c, row);
    if (s.state === 'COMPLETED') throw new AppError(409, 'ALREADY_COMPLETED', 'Tantangan ini sudah selesai');
    if (s.state === 'EXPIRED') throw new AppError(409, 'EXPIRED', 'Periode tantangan sudah berakhir. Ikuti ulang untuk memulai lagi.');
    if (s.nextCheckinAt) throw new AppError(429, 'CHECKIN_COOLDOWN', 'Kamu sudah mencatat progres. Coba lagi nanti.', { nextCheckinAt: s.nextCheckinAt });
  };
  assertCanCheckin(uc);
  const now = new Date();
  const saved = await db.transaction(async (client) => {
    const row = await db.one(
      `UPDATE "UserChallenge" SET progress = progress + 1, "lastCheckinAt" = $1,
         status = CASE WHEN progress + 1 >= $2 THEN 'COMPLETED'::"UserChallengeStatus" ELSE status END,
         "completedAt" = CASE WHEN progress + 1 >= $2 THEN $1 ELSE "completedAt" END
       WHERE id = $3 AND status = 'JOINED'
         AND "joinedAt" + make_interval(days => $4) >= $1
         AND ("lastCheckinAt" IS NULL OR "lastCheckinAt" + make_interval(secs => $5) <= $1)
       RETURNING *`,
      [now, c.target, uc.id, c.periodDays, env.challengeCooldownHours * 3600],
      client,
    );
    if (row) return row;
    // Lost the race (or state changed): report the current reason.
    assertCanCheckin(await db.one('SELECT * FROM "UserChallenge" WHERE id = $1', [uc.id], client));
    throw new AppError(409, 'CHECKIN_CONFLICT', 'Progres sedang diproses. Coba lagi.');
  });
  const done = saved.status === 'COMPLETED';
  const newlyEarned = await evaluateAchievements(userId);
  return { challenge: shape(c, saved), completed: done, newlyEarned };
}

module.exports = { list, join, checkin };
