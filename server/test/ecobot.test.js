const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const database = process.env.INTEGRATION_DATABASE_URL;
const enabled = process.env.TEST_ECOBOT === '1' && database && /test/i.test(new URL(database).pathname);

// Real Express, worker, Python SDK and PostgreSQL. Only model generation is deterministic.
test('EcoBot saves the same calculation as the form and preserves chat history', { skip: !enabled }, async (t) => {
  const model = http.createServer(async (req, res) => {
    let payload = '';
    for await (const chunk of req) payload += chunk;
    const messages = JSON.parse(payload).messages;
    const last = messages.at(-1);
    const prompt = messages.findLast((m) => m.role === 'user').content;
    if (last.role === 'tool' && prompt === 'provider offline') {
      res.writeHead(503).end('offline');
      return;
    }
    const args = { activity: 'transport', sub_type: 'private', simpan: prompt !== 'preview',
      inputs_json: JSON.stringify({ vehicle: 'motor', fuel: 'pertalite', distanceKm: 20, frequency: 'once' }) };
    const message = last.role === 'user'
      ? { content: '', tool_calls: [{ function: { name: 'hitung_aktivitas', arguments: args } }] }
      : { content: JSON.parse(last.content).resultKg + ' kg CO2e' };
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ model: 'test', done: true, message: { role: 'assistant', ...message } }));
  });
  await new Promise((resolve) => model.listen(0, '127.0.0.1', resolve));
  t.after(() => model.close());
  Object.assign(process.env, { DATABASE_URL: database, AUTH_SECRET: 'test-only-'.repeat(5),
    CLIENT_URL: 'http://localhost:5173', COOKIE_SECURE: 'false', AI_PROVIDER: 'ecobot',
    LLM_PROVIDER: 'ollama', OLLAMA_HOST: 'http://127.0.0.1:' + model.address().port });
  const db = require('../src/config/db');
  const app = require('../src/app');
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const email = 'ecobot-' + db.newId() + '@example.org';
  t.after(async () => {
    server.close();
    await db.query('DELETE FROM "User" WHERE email = $1', [email]);
    await db.pool.end();
  });
  const headers = { 'Content-Type': 'application/json' };
  const post = (route, body) => fetch(base + route, { method: 'POST', headers, body: JSON.stringify(body) });
  const user = await post('/auth/register', { email, name: 'Eco Tester', password: 'ExampleTest123' });
  assert.equal(user.status, 201);
  headers.Cookie = user.headers.getSetCookie()[0].split(';')[0];
  const chat = await post('/ai/chat', { message: 'Catat perjalanan motor 20 km', lang: 'id' });
  assert.match(await chat.text(), /1\.156 kg CO2e/);
  const read = async (route) => (await (await fetch(base + route, { headers })).json()).data;
  const records = await read('/calculations');
  assert.equal(records.count, 1);
  const item = records.items[0];
  const preview = await post('/calculations/preview', { activity: item.activitySlug, subType: item.subType, inputs: item.inputs });
  assert.equal(item.resultKg, (await preview.json()).data.resultKg);
  assert.equal((await read('/dashboard/summary')).thisMonthKg, 1.16);
  assert.equal((await read('/ai/history')).messages.length, 2);
  const estimate = await post('/ai/chat', { message: 'preview' });
  assert.match(await estimate.text(), /1\.156 kg CO2e/);
  const interrupted = await post('/ai/chat', { message: 'provider offline' });
  assert.match(await interrupted.text(), /provider_failed/);
  assert.equal((await read('/calculations')).count, 1, 'preview and failed turns must not save');

});
