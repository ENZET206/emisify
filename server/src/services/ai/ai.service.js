// AI features. Every answer comes from the configured provider: when it can't be used, the client gets an error,
// never a prepared substitute.
const { z } = require('zod');
const db = require('../../config/db');
const env = require('../../config/env');
const { AppError } = require('../../utils/http');
const { loadFactors } = require('../calculation.service');
const { emissionContext } = require('./context');
const { buildSystemPrompt, buildRecommendationPrompt } = require('./prompt');
const { ProviderError, fromThrown, describe, redact } = require('./errors');
const {
  emergent,
  openai,
  gemini,
  openrouter,
} = require('./providers/live.providers');

const LIVE = {
  emergent,
  openai,
  gemini,
  openrouter,
};
function configuredProvider() {
  const p = Object.hasOwn(LIVE, env.ai.provider) ? LIVE[env.ai.provider] : null;
  return p && p.isConfigured() ? p : null;
}

// ===== Availability =====
// "live" means the provider recently answered with the configured key and model, not merely that .env is filled in.
const OK_TTL_MS = 60000;
const FAIL_TTL_MS = 15000;
let health = null; // { ok, reason, at }
let probing = null;

const remember = (ok, reason = null) => { health = { ok, reason, at: Date.now() }; return health; };
const resetHealth = () => { health = null; probing = null; };

async function availability(provider) {
  if (health && Date.now() - health.at < (health.ok ? OK_TTL_MS : FAIL_TTL_MS)) return health;
  if (!provider.check) return { ok: false, reason: 'unverified' };
  probing ||= provider.check()
    .then(() => remember(true))
    .catch((err) => {
      const failure = fromThrown(err, provider.name);
      console.error('[ai] availability check failed:', redact(failure.message));
      return remember(false, failure.code);
    })
    .finally(() => { probing = null; });
  return probing;
}

async function status() {
  const provider = configuredProvider();
  const base = { provider: provider ? provider.name : env.ai.provider, model: env.ai.model || null };
  if (!provider) return { mode: 'unavailable', ...base, reason: 'not_configured' };
  const state = await availability(provider);
  return state.ok ? { mode: 'live', ...base } : { mode: 'unavailable', ...base, reason: state.reason };
}

// Logs the failure and updates availability. A refused or garbled answer says nothing about the service being down.
function recordFailure(provider, err) {
  const failure = fromThrown(err, provider.name);
  console.error(`[ai] ${provider.name} failed (${failure.code}):`, redact(failure.message));
  if (!['blocked', 'invalid_response', 'empty_response', 'incomplete'].includes(failure.code)) remember(false, failure.code);
  return failure;
}

// ===== Chat =====
async function recommendationContext(id, lang) {
  if (!id) return null;
  const r = await db.one('SELECT * FROM "Recommendation" WHERE id = $1', [id]);
  if (!r) throw new AppError(404, 'NOT_FOUND', 'Rekomendasi tidak ditemukan');
  const c = r.content[lang] || r.content.id;
  return { id: r.id, title: c.title, description: c.reason, assumption: c.assumption, reductionKgPerMonth: r.reductionKgPerMonth };
}

async function history(userId, recommendationId) {
  // IS NOT DISTINCT FROM also matches NULL = NULL (the general chat has no recommendation).
  // Rows with mode 'demo' are canned answers saved by the old version: they are not shown or sent to the model.
  const rows = await db.query(
    `SELECT * FROM "AiMessage" WHERE "userId" = $1 AND "recommendationId" IS NOT DISTINCT FROM $2 AND mode <> 'demo'
     ORDER BY "createdAt" DESC LIMIT 40`,
    [userId, recommendationId || null],
  );
  return rows.reverse().map((m) => ({ id: m.id, role: m.role, content: m.content, mode: m.mode, createdAt: m.createdAt }));
}

// Only complete question/answer pairs are replayed, so a failed question doesn't leave two user turns in a row.
function conversationForModel(messages) {
  const pairs = [];
  for (let i = 0; i < messages.length - 1; i += 1) {
    if (messages[i].role === 'user' && messages[i + 1].role === 'assistant') {
      pairs.push(messages[i], messages[i + 1]);
      i += 1;
    }
  }
  return pairs.slice(-10).map((m) => ({ role: m.role, content: m.content }));
}

const saveMessage = (userId, recommendationId, role, content, mode) => db.one(
  `INSERT INTO "AiMessage" (id, "userId", "recommendationId", role, content, mode)
   VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
  [db.newId(), userId, recommendationId, role, content, mode],
);

async function clear(userId, recommendationId) {
  await db.query(
    'DELETE FROM "AiMessage" WHERE "userId" = $1 AND "recommendationId" IS NOT DISTINCT FROM $2',
    [userId, recommendationId || null],
  );
}

// `message` keeps the two codes the client already knows; `code` and `detail` say what actually happened.
function emitFailure(emit, code, lang, partial) {
  emit({ type: 'error', message: partial ? 'stream_interrupted' : 'provider_failed', code, detail: describe(code, lang) });
  emit({ type: 'done', id: null, mode: partial ? 'live' : 'unavailable', failed: true });
}

// Streams the answer through `emit(event)`. Only a complete answer is stored.
async function chat(userId, { message, recommendationId, lang }, emit) {
  const recommendation = await recommendationContext(recommendationId, lang);
  const provider = configuredProvider();
  if (!provider) {
    emit({ type: 'meta', mode: 'unavailable', provider: env.ai.provider });
    emitFailure(emit, 'not_configured', lang, false);
    return;
  }
  const context = await emissionContext(userId);
  const system = buildSystemPrompt({ lang, context, recommendation, factors: await loadFactors() });
  const past = conversationForModel(await history(userId, recommendation?.id));
  await saveMessage(userId, recommendation?.id || null, 'user', message, 'user');

  let answer = '';
  const meta = {};
  try {
    for await (const text of provider.stream({ system, history: past, message, meta })) {
      // "live" is announced only once the provider has really started answering.
      if (!answer) emit({ type: 'meta', mode: 'live', provider: provider.name });
      answer += text;
      emit({ type: 'delta', text });
    }
    if (!answer.trim()) throw new ProviderError('empty_response');
  } catch (err) {
    const failure = recordFailure(provider, err);
    if (!answer) emit({ type: 'meta', mode: 'unavailable', provider: provider.name });
    emitFailure(emit, failure.code, lang, Boolean(answer));
    return;
  }
  remember(true);
  const saved = await saveMessage(userId, recommendation?.id || null, 'assistant', answer, 'live');
  emit({ type: 'done', id: saved.id, mode: 'live', ...(meta.truncated ? { truncated: true } : {}) });
}

// ===== Recommendations written by the AI from the user's own results =====
const HTTP_STATUS = { rate_limited: 429, timeout: 504 };

function parseRecommendations(text, context) {
  const types = context.byActivity.map((a) => a.activityType);
  const schema = z.object({
    items: z.array(z.object({
      activityType: z.enum(types),
      title: z.string().trim().min(1).max(120),
      reason: z.string().trim().min(1).max(800),
      steps: z.array(z.string().trim().min(1).max(300)).min(1).max(5),
    })).min(1).max(5),
  });
  let items;
  try {
    ({ items } = schema.parse(JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))));
  } catch {
    throw new ProviderError('invalid_response', 'Recommendation answer did not match the expected JSON shape');
  }
  if (!items.some((i) => i.activityType === context.topSource)) {
    throw new ProviderError('invalid_response', 'Recommendation answer ignored the biggest emission source');
  }
  return items.sort((a, b) => Number(b.activityType === context.topSource) - Number(a.activityType === context.topSource));
}

async function recommend(userId, lang) {
  const provider = configuredProvider();
  if (!provider) throw new AppError(503, 'AI_NOT_CONFIGURED', describe('not_configured', lang));
  const context = await emissionContext(userId);
  if (!context.topSource) {
    throw new AppError(422, 'NO_EMISSION_DATA', lang === 'en'
      ? 'No calculation with emissions in the last 30 days. Use the calculator first.'
      : 'Belum ada perhitungan beremisi dalam 30 hari terakhir. Gunakan kalkulator terlebih dahulu.');
  }
  try {
    let text = '';
    const meta = {};
    const request = { system: buildRecommendationPrompt({ lang, context }), history: [], message: 'Buat rekomendasi sekarang.', json: true, meta };
    for await (const chunk of provider.stream(request)) text += chunk;
    const items = parseRecommendations(text, context);
    remember(true);
    return {
      source: 'ai',
      provider: provider.name,
      model: env.ai.model || null,
      generatedAt: new Date().toISOString(),
      basis: { periodDays: context.periodDays, records: context.records, totalKg: context.totalKg, topSource: context.topSource, byActivity: context.byActivity },
      items,
    };
  } catch (err) {
    const failure = recordFailure(provider, err);
    throw new AppError(HTTP_STATUS[failure.code] || 502, 'AI_FAILED', describe(failure.code, lang), { reason: failure.code });
  }
}

module.exports = { chat, history, clear, status, recommend, resetHealth };
