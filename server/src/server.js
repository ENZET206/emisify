const env = require('./config/env');
const app = require('./app');
const db = require('./config/db');
const ai = require('./services/ai/ai.service');

const server = app.listen(env.port, () => {
  console.log(`Emisify API running on http://localhost:${env.port} (AI provider: ${env.ai.provider})`);
  ai.status().then((s) => {
    if (s.mode !== 'live') console.warn(`[ai] Fitur AI TIDAK AKTIF (${s.reason}). Periksa AI_PROVIDER, AI_MODEL, dan AI_API_KEY di server/.env.`);
  });
});

const shutdown = async () => {
  server.close();
  await db.pool.end();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
