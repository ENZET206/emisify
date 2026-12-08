// Memeriksa konfigurasi AI di server/.env dengan satu permintaan kecil yang nyata. Kunci API tidak ditampilkan.
const db = require('../src/config/db');
const ai = require('../src/services/ai/ai.service');
const providers = require('../src/services/ai/providers/live.providers');
const env = require('../src/config/env');
const { redact } = require('../src/services/ai/errors');

(async () => {
  const status = await ai.status();
  console.log('Status:', JSON.stringify(status));
  if (status.mode !== 'live' && status.reason !== 'unverified') {
    process.exitCode = 1;
    return;
  }
  let answer = '';
  const request = { system: 'Jawab sangat singkat dalam Bahasa Indonesia.', history: [], message: 'Apa kepanjangan CO2e?' };
  for await (const text of providers[env.ai.provider].stream(request)) answer += text;
  console.log('Jawaban model:', answer.trim() || '(kosong)');
  if (!answer.trim()) process.exitCode = 1;
})()
  .catch((e) => { console.error('GAGAL:', e.code || '', redact(e.message)); process.exitCode = 1; })
  .finally(() => db.pool.end());
