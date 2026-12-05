
const env = require('../../../config/env');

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

  async *stream({ system, history = [], message }) {
    const baseUrl = env.ai.baseUrl.replace(/\/+$/, '');

    const res = await fetch(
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

        signal: AbortSignal.timeout(60000),
      }
    );

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '');

      throw new Error(
        providerErrorMessage(detail, res.status, 'OpenAI')
      );
    }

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

  async *stream({ system, history = [], message }) {
    const baseUrl = (
      env.ai.baseUrl ||
      'https://openrouter.ai/api/v1'
    ).replace(/\/+$/, '');

    const res = await fetch(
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

        signal: AbortSignal.timeout(60000),
      }
    );

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '');

      throw new Error(
        providerErrorMessage(detail, res.status, 'OpenRouter')
      );
    }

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

const gemini = {
  name: 'gemini',

  isConfigured: () =>
    Boolean(env.ai.apiKey && env.ai.model),

  async *stream({ system, history = [], message }) {
    const model = encodeURIComponent(env.ai.model);

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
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

          generationConfig: {
            maxOutputTokens: 600,
            temperature: 0.7,
          },
        }),

        signal: AbortSignal.timeout(60000),
      }
    );

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '');

      throw new Error(
        providerErrorMessage(detail, res.status, 'Gemini')
      );
    }

    yield* readSse(res.body, (data) => {
      if (data.error) {
        throw new Error(
          data.error.message || 'Gemini stream error'
        );
      }

      return (
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || '')
          .join('') || ''
      );
    });
  },
};

// ==========================================
// EMERGENT BRIDGE
// Python service with Emergent Universal Key
// ==========================================

const emergent = {
  name: 'emergent',

  isConfigured: () =>
    Boolean(env.ai.bridgeUrl && env.ai.bridgeToken),

  async *stream({ system, history = [], message }) {
    const res = await fetch(env.ai.bridgeUrl, {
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

      signal: AbortSignal.timeout(60000),
    });

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '');

      throw new Error(
        providerErrorMessage(detail, res.status, 'Emergent Bridge')
      );
    }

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
