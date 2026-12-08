// Why an AI request failed. `code` is stable for the client; the log message stays on the server.
const env = require('../../config/env');

class ProviderError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'ProviderError';
    this.code = code;
  }
}

function fromHttp(status, message) {
  let code = 'provider_error';
  if (status === 401 || status === 403 || (status === 400 && /api.?key/i.test(message))) code = 'auth_failed';
  else if (status === 404) code = 'model_not_found';
  else if (status === 429) code = 'rate_limited';
  else if (status >= 500) code = 'provider_unavailable';
  return new ProviderError(code, message);
}

function fromThrown(err, provider = 'AI') {
  if (err instanceof ProviderError) return err;
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return new ProviderError('timeout', `${provider} request timed out`);
  if (err instanceof SyntaxError) return new ProviderError('invalid_response', `${provider} sent unreadable data`);
  return new ProviderError('network_error', `${provider} connection failed: ${err?.cause?.code || err?.message}`);
}

const MESSAGES = {
  not_configured: { id: 'Layanan AI belum dikonfigurasi di server.', en: 'The AI service is not configured on the server.' },
  auth_failed: { id: 'Kunci API AI ditolak. Hubungi pengelola aplikasi.', en: 'The AI API key was rejected. Contact the app administrator.' },
  model_not_found: { id: 'Model AI yang dikonfigurasi tidak ditemukan.', en: 'The configured AI model was not found.' },
  rate_limited: { id: 'Kuota layanan AI sedang habis. Coba lagi beberapa saat lagi.', en: 'The AI quota is exhausted for now. Please try again later.' },
  provider_unavailable: { id: 'Layanan AI sedang bermasalah. Coba lagi nanti.', en: 'The AI service is having problems. Please try again later.' },
  timeout: { id: 'Layanan AI terlalu lama menjawab. Coba lagi.', en: 'The AI service took too long to answer. Please try again.' },
  network_error: { id: 'Server tidak dapat menghubungi layanan AI.', en: 'The server could not reach the AI service.' },
  blocked: { id: 'Layanan AI menolak menjawab pertanyaan ini.', en: 'The AI service declined to answer this question.' },
  incomplete: { id: 'Jawaban AI terputus. Coba kirim lagi.', en: 'The AI answer was cut off. Please send it again.' },
  empty_response: { id: 'Layanan AI tidak mengirim jawaban. Coba lagi.', en: 'The AI service returned no answer. Please try again.' },
  invalid_response: { id: 'Jawaban AI tidak dapat dibaca. Coba lagi.', en: 'The AI answer could not be read. Please try again.' },
  provider_error: { id: 'Permintaan ke layanan AI gagal.', en: 'The request to the AI service failed.' },
};
const describe = (code, lang) => (MESSAGES[code] || MESSAGES.provider_error)[lang === 'en' ? 'en' : 'id'];

// Provider error bodies can echo parts of the key: never write them to the log.
function redact(text) {
  let s = String(text);
  if (env.ai.apiKey.length >= 8) s = s.split(env.ai.apiKey).join('[redacted]');
  return s.replace(/\b(sk-|AIza|AQ\.)[\w*.-]+/g, '[redacted]');
}

module.exports = { ProviderError, fromHttp, fromThrown, describe, redact };
