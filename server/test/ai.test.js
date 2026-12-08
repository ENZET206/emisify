// AI features over HTTP: configuration, availability, real user data in the prompt, and every failure path.
// Google is replaced by test/helpers/fake-gemini.js, so no key, network, or database is needed.
const { db, startServer } = require('./helpers/setup');
const { test, describe, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const env = require('../src/config/env');
const { signToken, COOKIE_NAME } = require('../src/middleware/auth');
const ai = require('../src/services/ai/ai.service');
const { fakeGemini } = require('./helpers/fake-gemini');
const { dayKeyToDate, todayKey } = require('../src/utils/time');

const KEY = 'AIza-kunci-rahasia-uji-123';
let api;
let close;
let jars;
let gemini;
let userId;
let logs;
let realError;

before(async () => { ({ request: api, close, jars } = await startServer()); });
after(() => close());
beforeEach(async () => {
  db._users.clear();
  db._calculations.length = 0;
  db._messages.length = 0;
  for (const k of Object.keys(jars)) delete jars[k];
  Object.assign(env.ai, { provider: 'gemini', apiKey: KEY, model: 'model-uji', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' });
  ai.resetHealth();
  // A fresh signed in user per test, created directly so the register and AI rate limits don't interfere.
  const user = db.createUser({ name: 'Budi', email: 'budi@contoh.id' });
  userId = user.id;
  jars.hp = `${COOKIE_NAME}=${signToken(user)}`;
  gemini = fakeGemini();
  logs = '';
  realError = console.error;
  console.error = (...a) => { logs += `${a.join(' ')}\n`; };
});
afterEach(() => { gemini.restore(); console.error = realError; });

function saveCalculation(activityType, resultKg, itemName) {
  db._calculations.push({
    userId, activityType, resultKg, subType: 'x', itemName: { id: itemName, en: itemName }, quantity: 1, unit: 'kWh', periodDays: 1,
    activityDate: dayKeyToDate(todayKey()), factorKey: 'electricity.grid',
  });
}
const events = (res) => res.body.split('\n\n').filter(Boolean).map((l) => JSON.parse(l.slice(6)));
const ask = async (message = 'Apa sumber emisi terbesar saya?') => events(await api('hp', 'POST', '/ai/chat', { message, lang: 'id' }));
const status = async () => (await api('hp', 'GET', '/ai/status')).body.data;
const answers = () => db._messages.filter((m) => m.role === 'assistant');

describe('tanpa konfigurasi: tidak ada jawaban pengganti', () => {
  for (const [label, changes] of [['tanpa API key', { apiKey: '' }], ['tanpa model', { model: '' }], ['AI_PROVIDER=demo dari .env lama', { provider: 'demo' }]]) {
    test(label, async () => {
      Object.assign(env.ai, changes);
      const s = await status();
      assert.equal(s.mode, 'unavailable');
      assert.equal(s.reason, 'not_configured');
      const out = await ask('Halo');
      assert.deepEqual(out.map((e) => e.type), ['meta', 'error', 'done']);
      assert.equal(out[1].code, 'not_configured');
      assert.equal(out[2].failed, true);
      assert.equal(db._messages.length, 0);
      const rec = await api('hp', 'POST', '/ai/recommendations', { lang: 'id' });
      assert.equal(rec.status, 503);
      assert.equal(rec.body.error.code, 'AI_NOT_CONFIGURED');
      assert.equal(gemini.calls.length, 0);
    });
  }
});

describe('status live hanya bila Gemini benar-benar menjawab', () => {
  test('pemeriksaan berhasil: live, kunci dikirim lewat header, hasil di-cache', async () => {
    assert.equal((await status()).mode, 'live');
    assert.equal((await status()).mode, 'live');
    assert.equal(gemini.calls.length, 1);
    assert.equal(gemini.calls[0].headers['x-goog-api-key'], KEY);
    assert.ok(!gemini.calls[0].url.includes(KEY));
  });

  test('kunci ditolak: tidak live, dan kunci tidak masuk log', async () => {
    gemini.probeStatus = 400;
    gemini.errorMessage = `API key not valid: ${KEY}`;
    const s = await status();
    assert.equal(s.mode, 'unavailable');
    assert.equal(s.reason, 'auth_failed');
    assert.ok(!logs.includes(KEY));
  });

  test('model tidak ada', async () => {
    gemini.probeStatus = 404;
    assert.equal((await status()).reason, 'model_not_found');
  });

  test('AI_BASE_URL milik provider lain tidak membuat kunci Gemini dikirim ke sana', async () => {
    env.ai.baseUrl = 'https://api.openai.com/v1';
    await status();
    assert.ok(gemini.calls[0].url.startsWith('https://generativelanguage.googleapis.com/v1beta/'));
  });
});

describe('chat', () => {
  test('memakai data perhitungan asli pengguna dan menyimpan jawaban', async () => {
    saveCalculation('AC', 167.04, 'AC kamar');
    saveCalculation('TRANSPORT', 5.72, 'Motor');
    gemini.reply = ['AC adalah ', 'sumber terbesarmu.'];
    const out = await ask();
    assert.deepEqual(out.map((e) => e.type), ['meta', 'delta', 'delta', 'done']);
    assert.equal(out[0].mode, 'live');
    const system = gemini.lastSystem();
    for (const part of ['"topSource":"AC"', '"totalKg":172.76', '"kg":167.04', 'AC kamar', 'electricity.grid = 0.87']) {
      assert.ok(system.includes(part), `prompt tidak memuat ${part}`);
    }
    assert.equal(gemini.lastBody().generationConfig.temperature, undefined);
    assert.equal(answers()[0].content, 'AC adalah sumber terbesarmu.');
    assert.equal(answers()[0].mode, 'live');
  });

  test('tanpa perhitungan: model diberi tahu belum ada data', async () => {
    await ask();
    assert.ok(gemini.lastSystem().includes('NO saved calculations'));
  });

  const failures = [
    ['kuota habis', { generateStatus: 429 }, 'rate_limited'],
    ['Gemini 500', { generateStatus: 503 }, 'provider_unavailable'],
    ['kunci ditolak', { generateStatus: 403 }, 'auth_failed'],
    ['timeout', { throws: Object.assign(new Error('timeout'), { name: 'TimeoutError' }) }, 'timeout'],
    ['jaringan putus', { throws: new TypeError('fetch failed') }, 'network_error'],
    ['jawaban kosong', { reply: [] }, 'empty_response'],
    ['diblokir', { reply: [], finishReason: 'SAFETY' }, 'blocked'],
  ];
  for (const [label, changes, code] of failures) {
    test(`${label}: error ${code}, tidak ada jawaban tersimpan`, async () => {
      Object.assign(gemini, changes);
      const out = await ask();
      assert.deepEqual(out.map((e) => e.type), ['meta', 'error', 'done']);
      assert.equal(out[0].mode, 'unavailable');
      assert.equal(out[1].message, 'provider_failed');
      assert.equal(out[1].code, code);
      assert.ok(out[1].detail);
      assert.equal(out[2].failed, true);
      assert.equal(answers().length, 0);
    });
  }

  test('setelah gagal karena kuota, status tidak lagi live', async () => {
    assert.equal((await status()).mode, 'live');
    gemini.generateStatus = 429;
    await ask();
    assert.equal((await status()).reason, 'rate_limited');
  });

  test('jawaban terputus di tengah tidak disimpan sebagai jawaban utuh', async () => {
    Object.assign(gemini, { reply: ['Setengah '], finishReason: null });
    const out = await ask();
    assert.equal(out.find((e) => e.type === 'error').message, 'stream_interrupted');
    assert.equal(answers().length, 0);
  });

  test('pertanyaan yang gagal dan jawaban demo lama tidak dikirim ulang ke model', async () => {
    db._messages.push({ id: '1', userId, recommendationId: null, role: 'assistant', content: 'jawaban demo lama', mode: 'demo', createdAt: new Date() });
    gemini.generateStatus = 500;
    await ask('pertanyaan gagal');
    gemini.generateStatus = 200;
    await ask('pertanyaan baru');
    assert.deepEqual(gemini.lastBody().contents.map((c) => c.parts[0].text), ['pertanyaan baru']);
    const history = (await api('hp', 'GET', '/ai/history')).body.data.messages;
    assert.ok(!history.some((m) => m.mode === 'demo'));
  });
});

describe('rekomendasi AI dari hasil perhitungan', () => {
  const item = (activityType) => ({ activityType, title: `Judul ${activityType}`, reason: 'Alasan', steps: ['Langkah'] });
  const generate = () => api('hp', 'POST', '/ai/recommendations', { lang: 'id' });

  beforeEach(() => {
    saveCalculation('ELECTRICITY', 87, 'Listrik rumah');
    saveCalculation('TRANSPORT', 10, 'Motor');
  });

  test('berhasil: dasar datanya disertakan dan sumber terbesar di urutan pertama', async () => {
    gemini.reply = [JSON.stringify({ items: [item('TRANSPORT'), item('ELECTRICITY')] })];
    const res = await generate();
    assert.equal(res.status, 200);
    assert.equal(res.body.data.source, 'ai');
    assert.equal(res.body.data.basis.topSource, 'ELECTRICITY');
    assert.equal(res.body.data.basis.totalKg, 97);
    assert.deepEqual(res.body.data.items.map((i) => i.activityType), ['ELECTRICITY', 'TRANSPORT']);
    assert.equal(gemini.lastBody().generationConfig.responseMimeType, 'application/json');
    assert.ok(gemini.lastSystem().includes('Listrik rumah'));
  });

  for (const [label, reply] of [
    ['bukan JSON', 'maaf'],
    ['mengabaikan sumber terbesar', JSON.stringify({ items: [item('TRANSPORT')] })],
    ['aktivitas yang tidak pernah dicatat', JSON.stringify({ items: [item('ELECTRICITY'), item('AC')] })],
  ]) {
    test(`jawaban ${label}: 502, bukan rekomendasi buatan`, async () => {
      gemini.reply = [reply];
      const res = await generate();
      assert.equal(res.status, 502);
      assert.equal(res.body.error.code, 'AI_FAILED');
      assert.equal(res.body.error.details.reason, 'invalid_response');
    });
  }

  test('kuota habis: 429 dengan alasan', async () => {
    gemini.generateStatus = 429;
    const res = await generate();
    assert.equal(res.status, 429);
    assert.equal(res.body.error.details.reason, 'rate_limited');
  });

  test('belum ada data: 422 tanpa memanggil Gemini', async () => {
    db._calculations.length = 0;
    const res = await generate();
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'NO_EMISSION_DATA');
    assert.equal(gemini.generations().length, 0);
  });
});

describe('production bebas demo', () => {
  test('tidak ada kode src/ atau database/ yang memuat provider demo atau data tiruan', () => {
    const fs = require('fs');
    const path = require('path');
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
      .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const root = path.join(__dirname, '..');
    const files = [...walk(path.join(root, 'src')), ...walk(path.join(root, 'database'))].filter((f) => f.endsWith('.js'));
    assert.ok(!files.some((f) => /demo|mock|fake/i.test(path.basename(f))));
    for (const file of files) {
      const code = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(code, /demo\.provider|fake-gemini|SEED_DEMO|mode:\s*'demo'/, file);
    }
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'database/seed.js'), 'utf8'), /INSERT INTO "(User|Calculation|UserRecommendation|UserChallenge|UserAchievement)"/);
  });
});
