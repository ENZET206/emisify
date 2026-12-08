
const env = require('../../../config/env');
const { ProviderError, fromHttp, fromThrown } = require('../errors');

const STREAM_TIMEOUT_MS = 60000;
const CHECK_TIMEOUT_MS = 5000;

// fetch() that always fails with a ProviderError, so callers can tell the reasons apart.
async function request(url, options, provider) {
  let res;
  try {
    res = await fetch(url, options);
  } catch (err) {
    throw fromThrown(err, provider);
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw fromHttp(res.status, providerErrorMessage(detail, res.status, provider));
  }
  return res;
}

// Cheap availability probe: reads metadata with the real key, generates nothing.
async function probe(url, headers, provider) {
  await request(url, { headers, signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) }, provider);
}

// ==========================================
// SSE STREAM READER
// ==========================================

async function* readSse(body, pick) {
  const decoder = new TextDecoder();
  let buffer = '';
  let dataLines = [];

  const processLine = (line) => {
    if (line === '') {
      if (!dataLines.length) return null;

      const data = dataLines.join('\n');
      dataLines = [];

      if (data === '[DONE]') {
        return { done: true };
      }

      return { payload: JSON.parse(data) };
    }

    if (line.startsWith(':')) return null;

    if (line.startsWith('data:')) {
      let value = line.slice(5);

      if (value.startsWith(' ')) {
        value = value.slice(1);
      }

      dataLines.push(value);
    }

    return null;
  };

  const consume = function* (final = false) {
    let newline;

    while ((newline = buffer.indexOf('\n')) !== -1) {
      let line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);

      if (line.endsWith('\r')) {
        line = line.slice(0, -1);
      }

      const result = processLine(line);

      if (result?.done) return;

      if (result?.payload !== undefined) {
        yield result.payload;
      }
    }

    if (final && buffer.length) {
      let line = buffer;
      buffer = '';

      if (line.endsWith('\r')) {
        line = line.slice(0, -1);
      }

      const result = processLine(line);

      if (result?.done) return;

      if (result?.payload !== undefined) {
        yield result.payload;
      }
    }

    if (final && dataLines.length) {
      const data = dataLines.join('\n');
      dataLines = [];

      if (data !== '[DONE]') {
        yield JSON.parse(data);
      }
    }
  };

  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });

    for (const payload of consume()) {
      const text = pick(payload);

      if (text) yield text;
    }
  }

  buffer += decoder.decode();

  for (const payload of consume(true)) {
    const text = pick(payload);

    if (text) yield text;
  }
}

// ==========================================
// ERROR HANDLER
// ==========================================

function providerErrorMessage(raw, status, provider = 'AI') {
  let message = '';

  try {
    const parsed = JSON.parse(raw);

    message =
      parsed?.error?.message ||
      parsed?.message ||
      '';
  } catch {
    message = raw;
  }

  message = String(
    message || 'No error details returned'
  )
    .replace(/\s+/g, ' ')
    .slice(0, 400);

  return `${provider} API error ${status}: ${message}`;
}

// ==========================================
// OPENAI COMPATIBLE PROVIDER
// Supports OpenAI, OpenRouter, Groq, etc.
// ==========================================

const openai = {
  name: 'openai',

  isConfigured: () =>
    Boolean(env.ai.apiKey && env.ai.model && env.ai.baseUrl),

  check: () => probe(
    `${env.ai.baseUrl.replace(/\/+$/, '')}/models/${encodeURIComponent(env.ai.model)}`,
    { Authorization: `Bearer ${env.ai.apiKey}` },
    'OpenAI'
  ),

  async *stream({ system, history = [], message }) {
    const baseUrl = env.ai.baseUrl.replace(/\/+$/, '');

    const res = await request(
      `${baseUrl}/chat/completions`,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.ai.apiKey}`,
        },

        body: JSON.stringify({
          model: env.ai.model,
          stream: true,
          max_tokens: 600,

          messages: [
            {
              role: 'system',
              content: system,
            },

            ...history,

            {
              role: 'user',
              content: message,
            },
          ],
        }),

        signal: AbortSignal.timeout(STREAM_TIMEOUT_MS),
      },
      'OpenAI'
    );

    yield* readSse(res.body, (data) => {
      if (data.error) {
        throw new Error(
          data.error.message || 'OpenAI stream error'
        );
      }

      return data.choices?.[0]?.delta?.content || '';
    });
  },
};

// ==========================================
// OPENROUTER PROVIDER
// OpenAI-compatible API
// ==========================================

const openrouter = {
  ...openai,

  name: 'openrouter',

  check: () => probe(
    `${env.ai.baseUrl.replace(/\/+$/, '')}/key`,
    { Authorization: `Bearer ${env.ai.apiKey}` },
    'OpenRouter'
  ),

  async *stream({ system, history = [], message }) {
    const baseUrl = env.ai.baseUrl.replace(/\/+$/, '');

    const res = await request(
      `${baseUrl}/chat/completions`,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.ai.apiKey}`,

          'HTTP-Referer': 'http://localhost:5173',
          'X-Title': 'Emisify',
        },

        body: JSON.stringify({
          model: env.ai.model,
          stream: true,
          max_tokens: 600,

          messages: [
            {
              role: 'system',
              content: system,
            },

            ...history,

            {
              role: 'user',
              content: message,
            },
          ],
        }),

        signal: AbortSignal.timeout(STREAM_TIMEOUT_MS),
      },
      'OpenRouter'
    );

    yield* readSse(res.body, (data) => {
      if (data.error) {
        throw new Error(
          data.error.message || 'OpenRouter stream error'
        );
      }

      return data.choices?.[0]?.delta?.content || '';
    });
  },
};

// ==========================================
// GEMINI NATIVE API
// Google AI Studio
// ==========================================

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

// The Gemini key is only ever sent to a Google host, even if AI_BASE_URL still points at another provider.
function geminiBaseUrl() {
  try {
    const url = new URL(env.ai.baseUrl);
    if (url.protocol === 'https:' && url.hostname.endsWith('.googleapis.com')) return env.ai.baseUrl.replace(/\/+$/, '');
  } catch { /* invalid URL: use the default */ }
  return GEMINI_BASE_URL;
}

const geminiModelUrl = () => `${geminiBaseUrl()}/models/${encodeURIComponent(env.ai.model.replace(/^models\//, ''))}`;

const gemini = {
  name: 'gemini',

  isConfigured: () =>
    Boolean(env.ai.apiKey && env.ai.model),

  check: () => probe(geminiModelUrl(), { 'x-goog-api-key': env.ai.apiKey }, 'Gemini'),

  // `json` asks for a JSON answer; `meta.truncated` is set when the answer hit the token limit.
  async *stream({ system, history = [], message, json = false, meta = {} }) {
    const res = await request(
      `${geminiModelUrl()}:streamGenerateContent?alt=sse`,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.ai.apiKey,
        },

        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: system }],
          },

          contents: [
            ...history.map((item) => ({
              role:
                item.role === 'assistant'
                  ? 'model'
                  : 'user',

              parts: [{ text: item.content }],
            })),

            {
              role: 'user',
              parts: [{ text: message }],
            },
          ],

          // No temperature/topP: Gemini 3.x deprecates them. The limit also covers thinking tokens.
          generationConfig: {
            maxOutputTokens: 2048,
            ...(json ? { responseMimeType: 'application/json' } : {}),
          },
        }),

        signal: AbortSignal.timeout(STREAM_TIMEOUT_MS),
      },
      'Gemini'
    );

    let finishReason = null;

    yield* readSse(res.body, (data) => {
      if (data.error) {
        throw fromHttp(data.error.code, data.error.message || 'Gemini stream error');
      }

      if (data.promptFeedback?.blockReason) {
        throw new ProviderError('blocked', `Gemini blocked the prompt: ${data.promptFeedback.blockReason}`);
      }

      const candidate = data.candidates?.[0];
      if (candidate?.finishReason) finishReason = candidate.finishReason;

      return (
        candidate?.content?.parts
          ?.filter((part) => !part.thought)
          .map((part) => part.text || '')
          .join('') || ''
      );
    });

    // A stream that ends without a finish reason was cut off; one that ends for safety is not an answer.
    if (!finishReason) throw new ProviderError('incomplete', 'Gemini stream ended without finishReason');
    if (finishReason === 'MAX_TOKENS') meta.truncated = true;
    else if (finishReason !== 'STOP') throw new ProviderError('blocked', `Gemini stopped: ${finishReason}`);
  },
};

// ==========================================
// EMERGENT BRIDGE
// Python service with Emergent Universal Key
// ==========================================

const emergent = {
  name: 'emergent',

  // No metadata endpoint on the bridge: availability is only known after a real answer.
  check: null,

  isConfigured: () =>
    Boolean(env.ai.bridgeUrl && env.ai.bridgeToken),

  async *stream({ system, history = [], message }) {
    const res = await request(env.ai.bridgeUrl, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
        'X-Bridge-Token': env.ai.bridgeToken,
      },

      body: JSON.stringify({
        system,
        history,
        message,

        model: env.ai.model || 'claude-sonnet-5-5',
        provider: 'anthropic',
      }),

      signal: AbortSignal.timeout(STREAM_TIMEOUT_MS),
    }, 'Emergent Bridge');

    yield* readSse(res.body, (data) => {
      if (data.type === 'error') {
        throw new Error(
          data.message || 'AI bridge stream error'
        );
      }

      return data.type === 'delta'
        ? data.text || ''
        : '';
    });
  },
};

// ==========================================
// EXPORT PROVIDERS
// ==========================================

module.exports = {
  openai,
  openrouter,
  gemini,
  emergent,
};
