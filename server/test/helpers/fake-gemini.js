// TEST ONLY: replaces calls to Google's Gemini API. Nothing under src/ imports this file.
// Requests to any other address (the local app under test) pass through to the real fetch.
const GOOGLE = 'https://generativelanguage.googleapis.com/';

const event = (data) => `data: ${JSON.stringify(data)}\n\n`;

function fakeGemini() {
  const realFetch = global.fetch;
  const fake = {
    calls: [],
    reply: ['Jawaban uji.'], // text chunks of the next generation
    finishReason: 'STOP', // null = the stream is cut off
    probeStatus: 200,
    generateStatus: 200,
    errorMessage: 'upstream error',
    throws: null, // error thrown by fetch itself (network, timeout)
    generations: () => fake.calls.filter((c) => c.body),
    lastBody: () => fake.generations().at(-1).body,
    lastSystem: () => fake.lastBody().systemInstruction.parts[0].text,
    restore: () => { global.fetch = realFetch; },
  };
  global.fetch = async (url, init = {}) => {
    const u = String(url);
    if (!u.startsWith(GOOGLE)) return realFetch(url, init);
    fake.calls.push({ url: u, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (fake.throws) throw fake.throws;
    const status = init.body ? fake.generateStatus : fake.probeStatus;
    if (status !== 200) return new Response(JSON.stringify({ error: { code: status, message: fake.errorMessage } }), { status });
    if (!init.body) return new Response(JSON.stringify({ name: 'models/model-uji' }), { status: 200 });
    const chunks = fake.reply.map((text) => event({ candidates: [{ content: { parts: [{ text }] } }] }));
    if (fake.finishReason) chunks.push(event({ candidates: [{ content: { parts: [] }, finishReason: fake.finishReason }] }));
    return new Response(chunks.join(''), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
  return fake;
}

module.exports = { fakeGemini };
