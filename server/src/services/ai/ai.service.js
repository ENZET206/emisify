const { insertCalculation } = require('../calculation.service');
const db = require('../../config/db');
const env = require('../../config/env');
const { AppError } = require('../../utils/http');
const { buildSystemPrompt } = require('./prompt');
const demo = require('./providers/demo.provider');
const {
  emergent,
  openai,
  gemini,
  openrouter,
} = require('./providers/live.providers');
const { dayKeyToDate, addDaysKey, todayKey } = require('../../utils/time');

const LIVE = {
  ecobot: require('./providers/ecobot'),
  emergent,
  openai,
  gemini,
  openrouter,
};
function activeProvider() {
  const p = LIVE[env.ai.provider];
  return p && p.isConfigured() ? p : null;
}

function status() {
  const p = activeProvider();
  return { mode: p ? 'live' : 'demo', provider: p ? p.name : 'demo', model: p ? env.ai.model || null : null };
}

const LABELS = { TRANSPORT: ['transportasi', 'transport'], ELECTRICITY: ['listrik', 'electricity'], AC: ['AC', 'AC'], ELECTRONICS: ['elektronik', 'electronics'] };

async function userContext(userId) {
  const rows = await db.query(
    `SELECT "activityType", SUM("resultKg") AS kg FROM "Calculation"
     WHERE "userId" = $1 AND "activityDate" >= $2 GROUP BY "activityType"`,
    [userId, dayKeyToDate(addDaysKey(todayKey(), -29))],
  );
  if (!rows.length) return { prompt: 'no calculations recorded yet', summary: null };
  const sorted = rows.sort((a, b) => b.kg - a.kg);
  const total = sorted.reduce((s, r) => s + r.kg, 0);
  const prompt = sorted.map((r) => `${LABELS[r.activityType][1]} ${r.kg.toFixed(1)} kg CO2e`).join(', ') + `; total ${total.toFixed(1)} kg CO2e`;
  const top = LABELS[sorted[0].activityType];
  return {
    prompt,
    summary: {
      id: `Catatan dari datamu: dalam 30 hari terakhir total estimasimu ${total.toFixed(1).replace('.', ',')} kg CO2e, dengan ${top[0]} sebagai penyumbang terbesar.`,
      en: `From your data: your estimated total over the last 30 days is ${total.toFixed(1)} kg CO2e, with ${top[1]} as the biggest contributor.`,
    },
  };
}

async function recommendationContext(id, lang) {
  if (!id) return null;
  const r = await db.one('SELECT * FROM "Recommendation" WHERE id = $1', [id]);
  if (!r) throw new AppError(404, 'NOT_FOUND', 'Rekomendasi tidak ditemukan');
  const c = r.content[lang] || r.content.id;
  return { id: r.id, title: c.title, description: c.reason, assumption: c.assumption, reductionKgPerMonth: r.reductionKgPerMonth };
}

async function history(userId, recommendationId) {
  // IS NOT DISTINCT FROM also matches NULL = NULL (the general chat has no recommendation).
  const rows = await db.query(
    `SELECT * FROM "AiMessage" WHERE "userId" = $1 AND "recommendationId" IS NOT DISTINCT FROM $2
     ORDER BY "createdAt" DESC LIMIT 40`,
    [userId, recommendationId || null],
  );
  return rows.reverse().map((m) => ({ id: m.id, role: m.role, content: m.content, mode: m.mode, createdAt: m.createdAt }));
}

const saveMessage = (userId, recommendationId, role, content, mode, client) => db.one(
  `INSERT INTO "AiMessage" (id, "userId", "recommendationId", role, content, mode)
   VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
  [db.newId(), userId, recommendationId, role, content, mode], client,
);

async function clear(userId, recommendationId) {
  await db.query(
    'DELETE FROM "AiMessage" WHERE "userId" = $1 AND "recommendationId" IS NOT DISTINCT FROM $2',
    [userId, recommendationId || null],
  );
}

// Streams the answer through `emit(event)`; demo is used only when no live provider is configured.
async function chat(userId, { message, recommendationId, lang }, emit) {
  const recommendation = await recommendationContext(recommendationId, lang);
  const ctx = await userContext(userId);
  const past = (await history(userId, recommendation?.id)).slice(-10).map((m) => ({ role: m.role, content: m.content }));
  await saveMessage(userId, recommendation?.id || null, 'user', message, 'user');

  const live = activeProvider();
  let mode = live ? 'live' : 'demo';
  let answer = '';
  const pending = [];
  const system = buildSystemPrompt({ lang, context: ctx.prompt, recommendation });

  emit({ type: 'meta', mode, provider: live ? live.name : 'demo' });
  if (live) {
    try {
      for await (const text of live.stream({ system, history: past, message, pending })) {
        answer += text;
        if (!pending.length) emit({ type: 'delta', text });
      }
    } catch (err) {
      // Do not silently replace a failed live response with a plausible-looking demo answer.
      // The server log contains the provider diagnostic; the client receives a safe error code.
      console.error('[ai] live provider failed:', err.message);
      emit({ type: 'error', message: answer ? 'stream_interrupted' : 'provider_failed' });
      if (!answer) {
        emit({ type: 'done', id: null, mode: 'live', failed: true });
        return;
      }
    }
  }

  // Demo is used only when no live provider is configured, never as a silent fallback
  // after an OpenAI request has actually been attempted.
  if (mode === 'demo') {
    for await (const text of demo.stream({ message, lang, contextSummary: ctx.summary, recommendation })) {
      answer += text;
      emit({ type: 'delta', text });
    }
  }
  const persistAnswer = (client) => saveMessage(userId, recommendation?.id || null, 'assistant', answer || '...', mode, client);
  const saved = pending.length ? await db.transaction(async (client) => {
    for (const result of pending) await insertCalculation(userId, result, client);
    return persistAnswer(client);
  }) : await persistAnswer();
  if (pending.length) emit({ type: 'delta', text: answer });
  emit({ type: 'done', id: saved.id, mode });
}

module.exports = { chat, history, clear, status };
