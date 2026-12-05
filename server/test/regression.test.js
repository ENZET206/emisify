// Regression tests for the HTTP 500 incident on /api/auth/providers and /api/auth/session
// (root cause: utils/http.js did not export `ok`, so every controller answering through ok() crashed),
// plus the related hardening in auth.service.js / mail.service.js. In-memory database, no PostgreSQL needed.
const { db, startServer } = require('./helpers/setup');
const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const http = require('../src/utils/http');
const { resetEmail } = require('../src/services/mail.service');

let api;
let close;
let jars;
before(async () => { ({ request: api, close, jars } = await startServer()); });
after(() => close());
beforeEach(() => {
  db._users.clear();
  db._resetTokens.clear();
  for (const k of Object.keys(jars)) delete jars[k];
});

const PASSWORD = 'Rahasia123';
const register = (device = 'hp', overrides = {}) => api(device, 'POST', '/auth/register', { name: 'Budi', email: 'budi@contoh.id', password: PASSWORD, ...overrides });
const sessionCookie = (user) => `emisify_token=${jwt.sign({ sub: user.id, ver: user.tokenVersion }, process.env.AUTH_SECRET, { algorithm: 'HS256' })}`;

// Temporarily replaces db.one (the services call it through the module object) and always restores it.
async function withDbOne(fake, fn) {
  const real = db.one;
  db._realOne = real; // lets the fake delegate to the original implementation
  db.one = fake;
  const realErr = console.error;
  console.error = () => {}; // the error middleware logs 500s; keep the test output clean
  try { return await fn(real); } finally { db.one = real; console.error = realErr; }
}

// forgot-password sends its mail in the background and, without SMTP, only logs it: capture the log to read the token.
async function requestResetToken(email) {
  let logged = '';
  const realLog = console.log;
  console.log = (...a) => { logged += `${a.join(' ')}\n`; };
  try {
    assert.equal((await api('x', 'POST', '/auth/forgot-password', { email, lang: 'id' })).status, 200);
    await new Promise((r) => setTimeout(r, 100));
  } finally { console.log = realLog; }
  const token = (logged.match(/token=([a-f0-9]{64})/) || [])[1];
  assert.ok(token, 'token reset tidak ditemukan di log email');
  return token;
}

describe('utils/http: kontrak respons', () => {
  test('mengekspor ok, asyncHandler, dan AppError', () => {
    for (const name of ['ok', 'asyncHandler', 'AppError']) assert.equal(typeof http[name], 'function', `${name} hilang`);
  });

  test('ok() membungkus data sebagai { success: true, data } dengan status default 200', () => {
    const sent = {};
    const res = { status(s) { sent.status = s; return this; }, json(b) { sent.body = b; return this; } };
    http.ok(res, { a: 1 });
    assert.deepEqual(sent, { status: 200, body: { success: true, data: { a: 1 } } });
    http.ok(res, { b: 2 }, 201);
    assert.equal(sent.status, 201);
  });
});

describe('GET /auth/providers', () => {
  test('200 dengan { google, email } boolean (bukan 500)', async () => {
    const res = await api('tamu', 'GET', '/auth/providers');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { success: true, data: { google: true, email: false } });
  });
});

describe('GET /auth/session', () => {
  test('tanpa cookie: 200 dengan user null dan jam server', async () => {
    const res = await api('tamu', 'GET', '/auth/session');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user, null);
    assert.match(res.body.data.today, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof res.body.data.timezone, 'string');
  });

  test('cookie valid: user terisi tanpa passwordHash/tokenVersion', async () => {
    await register('hp');
    const res = await api('hp', 'GET', '/auth/session');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.email, 'budi@contoh.id');
    for (const secret of ['passwordHash', 'tokenVersion']) assert.ok(!(secret in res.body.data.user), `${secret} bocor`);
  });

  test('cookie rusak atau token kedaluwarsa: 200 dengan user null (bukan 401/500)', async () => {
    jars.rusak = 'emisify_token=bukan.jwt.valid';
    assert.equal((await api('rusak', 'GET', '/auth/session')).body.data.user, null);
    const expired = jwt.sign({ sub: 'x', ver: 0 }, process.env.AUTH_SECRET, { algorithm: 'HS256', expiresIn: -10 });
    jars.lama = `emisify_token=${expired}`;
    const res = await api('lama', 'GET', '/auth/session');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user, null);
  });

  test('sesi yang dicabut (ganti password di perangkat lain): user null', async () => {
    await register('hp');
    await api('laptop', 'POST', '/auth/login', { email: 'budi@contoh.id', password: PASSWORD });
    await api('hp', 'PATCH', '/user/password', { currentPassword: PASSWORD, newPassword: 'Baru12345' });
    const res = await api('laptop', 'GET', '/auth/session');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user, null);
  });

  test('database bermasalah tetap 500, TIDAK disamarkan menjadi "belum login"', async () => {
    const user = db.createUser({ name: 'Budi', email: 'budi@contoh.id', passwordHash: 'x' });
    jars.hp = sessionCookie(user);
    const res = await withDbOne(async () => { throw new Error('koneksi database putus'); }, () => api('hp', 'GET', '/auth/session'));
    assert.equal(res.status, 500);
    assert.equal(res.body.error.code, 'INTERNAL_ERROR');
  });
});

describe('pendaftaran paralel (race condition)', () => {
  test('benturan UNIQUE index saat INSERT dijawab 409 emailTaken, bukan 500', async () => {
    db.createUser({ name: 'Budi', email: 'budi@contoh.id', passwordHash: 'x' });
    let skipped = false;
    // Simulates losing the race: the pre-check does not see the other request's row yet, the INSERT then hits the UNIQUE index.
    const res = await withDbOne(async (text, params) => {
      if (!skipped && /WHERE email = \$1$/.test(text.replace(/\s+/g, ' ').trim())) { skipped = true; return null; }
      return db._realOne(text, params);
    }, () => register('hp'));
    assert.equal(res.status, 409);
    assert.equal(res.body.error.details.fields.email.code, 'emailTaken');
    assert.equal(db._users.size, 1);
  });
});

describe('login Google', () => {
  const realFetch = global.fetch;
  const info = { iss: 'https://accounts.google.com', aud: 'test-google-client-id', email_verified: 'true', email: 'gita@contoh.id', sub: 'google-777', name: 'Gita' };
  before(() => {
    // Only Google's endpoints are faked; requests from the test client to the local app pass through.
    global.fetch = async (url, init) => {
      const u = String(url);
      // tokeninfo first: its URL also starts with the token endpoint's URL.
      if (u.startsWith('https://oauth2.googleapis.com/tokeninfo')) return new Response(JSON.stringify(info), { status: 200 });
      if (u.startsWith('https://oauth2.googleapis.com/token')) return new Response(JSON.stringify({ id_token: 'fake-id-token' }), { status: 200 });
      return realFetch(url, init);
    };
  });
  after(() => { global.fetch = realFetch; });

  async function googleLogin(device) {
    const redirectUri = 'http://localhost:5173/auth/google';
    const start = await api(device, 'POST', '/auth/google/url', { redirectUri });
    assert.equal(start.status, 200);
    const state = new URL(start.body.data.url).searchParams.get('state');
    return api(device, 'POST', '/auth/google/callback', { code: 'kode', state, redirectUri });
  }

  test('akun baru dibuat dari Google (tanpa password)', async () => {
    const res = await googleLogin('hp');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.googleLinked, true);
    assert.equal(res.body.data.user.hasPassword, false);
  });

  test('benturan UNIQUE saat login Google pertama kali: dicoba ulang dan berhasil (bukan 500)', async () => {
    db.createUser({ name: 'Gita', email: 'gita@contoh.id', passwordHash: 'x' });
    let skipped = false;
    const res = await withDbOne(async (text, params) => {
      if (!skipped && /WHERE email = \$1$/.test(text.replace(/\s+/g, ' ').trim())) { skipped = true; return null; }
      return db._realOne(text, params);
    }, () => googleLogin('hp'));
    assert.equal(res.status, 200);
    assert.equal(db._users.size, 1, 'tidak boleh membuat akun ganda');
    assert.equal([...db._users.values()][0].googleId, 'google-777');
  });
});

describe('reset password', () => {
  test('token berlaku sekali: reset berhasil, pemakaian kedua ditolak, sesi lama dicabut', async () => {
    await register('hp');
    const token = await requestResetToken('budi@contoh.id');
    assert.equal((await api('x', 'GET', `/auth/reset-password/check?token=${token}`)).status, 200);

    assert.equal((await api('x', 'POST', '/auth/reset-password', { token, password: 'PassBaru123' })).status, 200);
    assert.equal((await api('x', 'POST', '/auth/reset-password', { token, password: 'PassLain123' })).status, 400);
    assert.equal((await api('hp', 'GET', '/auth/me')).status, 401, 'sesi lama harus dicabut');
    assert.equal((await api('x', 'POST', '/auth/login', { email: 'budi@contoh.id', password: 'PassBaru123' })).status, 200);
    assert.equal((await api('y', 'POST', '/auth/login', { email: 'budi@contoh.id', password: PASSWORD })).status, 401);
  });

  test('dua permintaan paralel dengan token yang sama: tepat satu yang berhasil', async () => {
    await register('hp');
    const token = await requestResetToken('budi@contoh.id');
    const results = await Promise.all([
      api('a', 'POST', '/auth/reset-password', { token, password: 'PassSatu123' }),
      api('b', 'POST', '/auth/reset-password', { token, password: 'PassDua1234' }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  });

  test('token kedaluwarsa ditolak', async () => {
    await register('hp');
    const token = await requestResetToken('budi@contoh.id');
    for (const t of db._resetTokens.values()) t.expiresAt = new Date(Date.now() - 1000);
    assert.equal((await api('x', 'POST', '/auth/reset-password', { token, password: 'PassBaru123' })).status, 400);
  });

  test('email tidak terdaftar dijawab sama (tidak membocorkan keberadaan akun)', async () => {
    const res = await api('x', 'POST', '/auth/forgot-password', { email: 'tidak-ada@contoh.id', lang: 'id' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.sent, true);
  });
});

describe('email reset', () => {
  test('versi teks memakai nama apa adanya, versi HTML tetap di-escape', () => {
    const mail = resetEmail({ name: 'Andi & <Budi>', link: 'http://localhost:5173/reset-password?token=abc', minutes: 60, lang: 'id' });
    assert.ok(mail.text.includes('Halo Andi & <Budi>,'), 'teks polos tidak boleh berisi entitas HTML');
    assert.ok(mail.html.includes('Andi &amp; &lt;Budi&gt;'), 'HTML wajib di-escape');
    assert.ok(!mail.html.includes('<Budi>'));
  });
});
