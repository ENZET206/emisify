// End-to-end test: the REAL Express app against a REAL PostgreSQL database (no fakes).
//
// Safety: it only runs when INTEGRATION_DATABASE_URL points to a database whose NAME CONTAINS "test",
// so it can never touch your development data. It creates and deletes its own throw-away user.
// The database must already have the schema and reference data:
//   createdb emisify_test
//   DATABASE_URL=...emisify_test yarn db:init && DATABASE_URL=...emisify_test yarn seed
//   INTEGRATION_DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/emisify_test yarn test:integration
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

const url = process.env.INTEGRATION_DATABASE_URL || '';
let dbName = '';
try { dbName = decodeURIComponent(new URL(url).pathname.slice(1)); } catch { /* not set / invalid */ }
const enabled = Boolean(url) && /test/i.test(dbName);
const skip = enabled ? false : 'set INTEGRATION_DATABASE_URL ke database KHUSUS uji (nama database harus mengandung "test") yang sudah di-init dan di-seed';

const ORIGIN = 'http://localhost:5173';
const PASSWORD = 'Rahasia123';

describe('integrasi: Express + PostgreSQL nyata', { skip }, () => {
  let server;
  let base;
  let db;
  let jar = '';
  const email = `integration_${Date.now()}@contoh.id`;
  const state = {};

  // Minimal client with one cookie jar (the session cookie).
  async function call(method, p, body, { raw = false, cookie = jar } = {}) {
    const headers = { Origin: ORIGIN };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(base + p, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    for (const c of res.headers.getSetCookie()) {
      const pair = c.split(';')[0];
      if (pair.startsWith('emisify_token=')) jar = pair.endsWith('=') ? '' : pair;
      if (pair.startsWith('emisify_g_state=')) state.google = pair;
    }
    const type = res.headers.get('content-type') || '';
    const data = raw ? Buffer.from(await res.arrayBuffer()) : type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  }

  before(async () => {
    // Must be set before src/config/env.js is loaded. The developer's real .env is never used for these.
    Object.assign(process.env, {
      DATABASE_URL: url, AUTH_SECRET: 'integration-secret-'.padEnd(48, 'x'), CLIENT_URL: ORIGIN, COOKIE_SECURE: 'false',
      SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', AI_PROVIDER: 'gemini', AI_API_KEY: '', AI_MODEL: '', AI_BASE_URL: '',
      GOOGLE_CLIENT_ID: 'test-google-client-id', GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
    });
    const app = require('../src/app');
    db = require('../src/config/db');
    server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
    base = `http://localhost:${server.address().port}/api`;
  });

  after(async () => {
    if (!enabled) return;
    await db.query('DELETE FROM "User" WHERE email = $1', [email]); // cascades to all of the user's data
    await new Promise((resolve) => server.close(resolve));
    await db.pool.end();
  });

  test('health, providers dan session anonim (insiden HTTP 500)', async () => {
    assert.equal((await call('GET', '/health')).status, 200);
    const prov = await call('GET', '/auth/providers');
    assert.equal(prov.status, 200);
    assert.deepEqual(prov.data.data, { google: true, email: false });
    const sess = await call('GET', '/auth/session');
    assert.equal(sess.status, 200);
    assert.equal(sess.data.data.user, null);
  });

  test('daftar, session, me, login salah, email ganda', async () => {
    const reg = await call('POST', '/auth/register', { name: 'Integrasi', email, password: PASSWORD, age: 22 });
    assert.equal(reg.status, 201);
    assert.ok(!('passwordHash' in reg.data.data.user) && !('tokenVersion' in reg.data.data.user));
    assert.equal((await call('GET', '/auth/session')).data.data.user.email, email);
    assert.equal((await call('GET', '/auth/me')).status, 200);
    assert.equal((await call('POST', '/auth/login', { email, password: 'Salah12345' }, { cookie: '' })).status, 401);
    assert.equal((await call('POST', '/auth/register', { name: 'Integrasi', email: email.toUpperCase(), password: PASSWORD }, { cookie: '' })).status, 409);
  });

  test('pendaftaran paralel dengan email sama: satu 201, sisanya 409 (bukan 500)', async () => {
    const e = `race_${Date.now()}@contoh.id`;
    try {
      const rs = await Promise.all([1, 2, 3, 4].map(() => call('POST', '/auth/register', { name: 'Race User', email: e, password: PASSWORD }, { cookie: '' })));
      assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409, 409, 409]);
    } finally { await db.query('DELETE FROM "User" WHERE email = $1', [e]); }
    // restore this suite's session (the parallel calls above must not have replaced it)
    assert.equal((await call('POST', '/auth/login', { email, password: PASSWORD }, { cookie: '' })).status, 200);
  });

  test('kalkulator: preview, buat, daftar, ubah, ekspor, hapus', async () => {
    const inputs = { vehicle: 'motor', fuel: 'pertalite', distanceKm: 10, frequency: 'daily', count: 3, activityDate: new Date().toISOString().slice(0, 10) };
    assert.equal((await call('GET', '/activities/categories')).status, 200);
    const prev = await call('POST', '/calculations/preview', { activity: 'transport', subType: 'private', inputs });
    assert.equal(prev.status, 200);
    assert.ok(prev.data.data.resultKg > 0, 'faktor emisi belum di-seed? jalankan yarn seed');
    const created = await call('POST', '/calculations', { activity: 'transport', subType: 'private', inputs });
    assert.equal(created.status, 201);
    state.calcId = created.data.data.id;
    assert.ok((await call('GET', '/calculations?range=30d&sort=highest')).data.data.count >= 1);
    assert.equal((await call('GET', '/calculations?page=1&pageSize=5')).data.data.page, 1);
    assert.equal((await call('GET', `/calculations/${state.calcId}`)).status, 200);
    assert.equal((await call('GET', `/items/${state.calcId}`)).status, 200);
    assert.equal((await call('PATCH', `/calculations/${state.calcId}`, { inputs: { ...inputs, distanceKm: 20 } })).data.data.inputs.distanceKm, 20);
    const csv = await call('GET', '/calculations/export?format=csv', undefined, { raw: true });
    assert.ok(csv.headers.get('content-type').includes('text/csv'));
    const pdf = await call('GET', '/calculations/export?format=pdf&lang=en', undefined, { raw: true });
    assert.equal(pdf.data.subarray(0, 4).toString(), '%PDF');
  });

  test('dashboard dan dampak', async () => {
    assert.equal((await call('GET', '/dashboard/summary')).data.data.hasData, true);
    assert.equal((await call('GET', '/impact?range=all')).status, 200);
    assert.equal((await call('GET', '/impact/vehicle?range=all')).status, 200);
    assert.equal((await call('GET', '/impact/tidak-ada')).status, 404);
  });

  test('rekomendasi, tantangan, progres', async () => {
    const recs = await call('GET', '/recommendations');
    assert.equal(recs.status, 200);
    const recId = recs.data.data.items[0]?.id;
    assert.ok(recId, 'data rekomendasi belum di-seed? jalankan yarn seed');
    assert.equal((await call('GET', `/recommendations/${recId}`)).status, 200);
    assert.equal((await call('PATCH', `/user/recommendations/${recId}`, { status: 'IN_PROGRESS' })).status, 200);
    assert.equal((await call('PATCH', `/user/recommendations/${recId}`, { status: 'DONE' })).status, 200);

    const chs = await call('GET', '/challenges');
    const chId = chs.data.data.items[0]?.id;
    assert.ok(chId, 'data tantangan belum di-seed? jalankan yarn seed');
    assert.equal((await call('POST', `/challenges/${chId}/join`)).status, 200);
    const checkin = await call('PATCH', `/challenges/${chId}/progress`);
    assert.equal(checkin.status, 200);
    assert.equal(checkin.data.data.challenge.progress, 1);
    assert.equal((await call('PATCH', `/challenges/${chId}/progress`)).status, 429, 'cooldown check-in');
    assert.equal((await call('GET', '/progress')).status, 200);
  });

  test('hasil tersimpan sama dengan preview dan dapat diambil kembali', async () => {
    const today = (await call('GET', '/activities/categories')).data.data.today;
    const body = { activity: 'ac', subType: 'non_inverter', inputs: { pk: '1', units: 1, hoursPerDay: 8, days: 30, activityDate: today } };
    const preview = (await call('POST', '/calculations/preview', body)).data.data;
    assert.equal(preview.resultKg, 167.04);
    const created = (await call('POST', '/calculations', body)).data.data;
    const row = await db.one('SELECT * FROM "Calculation" WHERE id = $1', [created.id]);
    assert.equal(row.resultKg, 167.04);
    assert.equal(row.factorValue, 0.87);
    assert.equal(row.factorUnit, 'kg CO2e/kWh');
    assert.equal(row.factorStatus, 'ESTIMATE');
    const fetched = (await call('GET', `/calculations/${created.id}`)).data.data;
    assert.equal(fetched.resultKg, 167.04);
    assert.deepEqual(fetched.breakdown, preview.breakdown);
    assert.ok(fetched.breakdown.assumptions.length > 0);
  });

  test('catatan lama berfaktor DEMO bisa dihitung ulang, tidak diubah tanpa --apply', async () => {
    const { recalculateLegacy } = require('../src/services/calculation.service');
    const today = (await call('GET', '/activities/categories')).data.data.today;
    const body = { activity: 'transport', subType: 'private', inputs: { vehicle: 'motor', fuel: 'pertalite', distanceKm: 100, frequency: 'once', activityDate: today } };
    const { id } = (await call('POST', '/calculations', body)).data.data;
    await db.query(`UPDATE "Calculation" SET "factorStatus" = 'DEMO', "factorValue" = 0.0578, "resultKg" = 5.78 WHERE id = $1`, [id]);
    const read = () => db.one('SELECT "resultKg", "factorStatus" FROM "Calculation" WHERE id = $1', [id]);

    const dry = await recalculateLegacy();
    assert.ok(dry.changed.some((c) => c.id === id && c.newKg === 5.72));
    assert.deepEqual(await read(), { resultKg: 5.78, factorStatus: 'DEMO' });

    await recalculateLegacy({ apply: true });
    assert.deepEqual(await read(), { resultKg: 5.72, factorStatus: 'ESTIMATE' });
    await call('DELETE', `/calculations/${id}`);
  });

  test('Tanya AI tanpa konfigurasi: status tidak aktif dan error jelas, tanpa jawaban pengganti', async () => {
    const status = (await call('GET', '/ai/status')).data.data;
    assert.equal(status.mode, 'unavailable');
    assert.equal(status.reason, 'not_configured');
    const chat = await call('POST', '/ai/chat', { message: 'Bagaimana cara hemat listrik AC?', lang: 'id' });
    assert.ok(String(chat.data).includes('"code":"not_configured"'));
    assert.ok(!String(chat.data).includes('"type":"delta"'));
    assert.equal((await call('GET', '/ai/history')).data.data.messages.length, 0);
    assert.equal((await call('POST', '/ai/recommendations', { lang: 'id' })).status, 503);
  });

  test('Tanya AI dengan Gemini tiruan: data asli dari PostgreSQL, riwayat tersimpan', async () => {
    const env = require('../src/config/env');
    const ai = require('../src/services/ai/ai.service');
    const { fakeGemini } = require('./helpers/fake-gemini');
    Object.assign(env.ai, { apiKey: 'kunci-uji-integrasi', model: 'model-uji' });
    ai.resetHealth();
    const gemini = fakeGemini();
    try {
      assert.equal((await call('GET', '/ai/status')).data.data.mode, 'live');
      gemini.reply = ['Sumber terbesarmu adalah AC.'];
      const chat = await call('POST', '/ai/chat', { message: 'Apa sumber terbesar saya?', lang: 'id' });
      assert.ok(String(chat.data).includes('"type":"done"'));
      assert.ok(gemini.lastSystem().includes('"topSource":"AC"'));
      assert.deepEqual((await call('GET', '/ai/history')).data.data.messages.map((m) => m.mode), ['user', 'live']);

      gemini.reply = [JSON.stringify({ items: [{ activityType: 'AC', title: 'Atur AC', reason: 'AC terbesar', steps: ['Pakai timer'] }] })];
      const recs = await call('POST', '/ai/recommendations', { lang: 'id' });
      assert.equal(recs.status, 200);
      assert.equal(recs.data.data.basis.topSource, 'AC');

      await db.query(`INSERT INTO "AiMessage" (id, "userId", role, content, mode) SELECT $1, id, 'assistant', 'jawaban lama', 'demo' FROM "User" WHERE email = $2`, [db.newId(), email]);
      assert.ok(!(await call('GET', '/ai/history')).data.data.messages.some((m) => m.mode === 'demo'));
      assert.equal((await call('DELETE', '/ai/history')).status, 200);
    } finally {
      gemini.restore();
      Object.assign(env.ai, { apiKey: '', model: '' });
      ai.resetHealth();
    }
  });

  test('profil, target, ganti password mempertahankan sesi', async () => {
    assert.equal((await call('PATCH', '/user/target', { monthlyTargetKg: 120 })).data.data.user.monthlyTargetKg, 120);
    assert.equal((await call('PATCH', '/user/profile', { name: 'Integrasi Baru', age: 23 })).data.data.user.name, 'Integrasi Baru');
    assert.equal((await call('PATCH', '/user/password', { currentPassword: PASSWORD, newPassword: 'Baru123456' })).status, 200);
    assert.equal((await call('GET', '/auth/me')).status, 200, 'sesi perangkat ini tetap berlaku');
  });

  test('lupa password: alur nyata, token sekali pakai, sesi lama dicabut', async () => {
    let logged = '';
    const realLog = console.log;
    console.log = (...a) => { logged += `${a.join(' ')}\n`; };
    try {
      assert.equal((await call('POST', '/auth/forgot-password', { email, lang: 'id' }, { cookie: '' })).status, 200);
      await new Promise((r) => setTimeout(r, 300));
    } finally { console.log = realLog; }
    const token = (logged.match(/token=([a-f0-9]{64})/) || [])[1];
    assert.ok(token, 'token reset tidak muncul di log email (SMTP kosong)');
    assert.equal((await call('GET', `/auth/reset-password/check?token=${token}`)).status, 200);
    const [r1, r2] = await Promise.all([
      call('POST', '/auth/reset-password', { token, password: 'Reset12345' }, { cookie: '' }),
      call('POST', '/auth/reset-password', { token, password: 'Reset67890' }, { cookie: '' }),
    ]);
    assert.deepEqual([r1.status, r2.status].sort(), [200, 400]);
    state.password = r1.status === 200 ? 'Reset12345' : 'Reset67890'; // which parallel request wins is not deterministic
    assert.equal((await call('GET', '/auth/me')).status, 401, 'sesi lama dicabut setelah reset');
  });

  test('Google OAuth: URL, allow-list redirect, state', async () => {
    const good = await call('POST', '/auth/google/url', { redirectUri: `${ORIGIN}/auth/google` }, { cookie: '' });
    assert.equal(good.status, 200);
    assert.ok(good.data.data.url.startsWith('https://accounts.google.com/'));
    assert.equal((await call('POST', '/auth/google/url', { redirectUri: 'https://situs-jahat.example/auth/google' }, { cookie: '' })).status, 400);
    assert.equal((await call('POST', '/auth/google/callback', { code: 'x', state: 'salah', redirectUri: `${ORIGIN}/auth/google` }, { cookie: '' })).status, 400);
  });

  test('keluar, route tak dikenal, hapus akun (cascade)', async () => {
    assert.equal((await call('POST', '/auth/login', { email, password: state.password }, { cookie: '' })).status, 200);
    assert.equal((await call('GET', '/tidak/ada')).data.error.code, 'NOT_FOUND');
    assert.equal((await call('DELETE', `/calculations/${state.calcId}`)).status, 200);
    assert.equal((await call('POST', '/auth/logout')).status, 200);
    assert.equal((await call('GET', '/auth/me')).status, 401);
    assert.equal((await call('POST', '/auth/login', { email, password: state.password }, { cookie: '' })).status, 200);
    assert.equal((await call('DELETE', '/user', { password: state.password })).status, 200);
    const left = await db.one('SELECT COUNT(*)::int AS n FROM "User" WHERE email = $1', [email]);
    assert.equal(left.n, 0);
  });
});
