const path = require('path');
// Load this backend's .env regardless of the shell's current working directory.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

const AI_BASE_URLS = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
};
const aiProvider = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();

const env = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: required('DATABASE_URL'),
  authSecret: required('AUTH_SECRET'),
  clientUrls: required('CLIENT_URL').split(',').map((s) => s.trim()).filter(Boolean),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  tokenTtlDays: Number(process.env.AUTH_TOKEN_TTL_DAYS || 7),
  challengeCooldownHours: Number(process.env.CHALLENGE_CHECKIN_COOLDOWN_HOURS ?? 20),
  appUrl: process.env.APP_URL || required('CLIENT_URL').split(',')[0].trim(),
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  resetTokenMinutes: Number(process.env.RESET_TOKEN_MINUTES || 60),
  ai: {
    provider: aiProvider,
    apiKey: (process.env.AI_API_KEY || '').trim(),
    model: (process.env.AI_MODEL || '').trim(),
    baseUrl: (process.env.AI_BASE_URL || '').trim() || AI_BASE_URLS[aiProvider] || '',
    bridgeUrl: process.env.AI_BRIDGE_URL || '',
    bridgeToken: process.env.AI_BRIDGE_TOKEN || '',
  },
};

module.exports = env;
