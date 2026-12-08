const { isDeepStrictEqual } = require('node:util');
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { ACTIVITY_TYPES } = require('../../calculator/definitions');
const calculations = require('../../calculation.service');
const { calculationBody } = require('../../../validators/app.validator');
const { todayKey } = require('../../../utils/time');

const directory = path.resolve(__dirname, '../../../../../eco-chatbot');
const venv = path.join(directory, 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

async function executeTool(pending, { tool, args }) {
  if (tool === 'fields') {
    const activity = ACTIVITY_TYPES.find((item) => item.slug === args.activity);
    const sub = activity?.subTypes[args.subType];
    if (!sub?.fields) return { error: 'Kategori tidak tersedia' };
    return sub.fields;
  }
  if (!['preview', 'save'].includes(tool)) throw new Error('Tool tidak tersedia');
  const body = calculationBody.parse(args);
  body.inputs.activityDate ??= todayKey();
  const result = await calculations.prepare(body);
  if (tool === 'save' && !pending.some((r) => r.activitySlug === result.activitySlug && r.subType === result.subType && isDeepStrictEqual(r.inputs, result.inputs))) {
    pending.push(result);
  }
  return { quantity: result.quantity, unit: result.unit, resultKg: result.resultKg, factor: { key: result.factor.key, value: result.factor.value }, activityDate: result.activityDate };
}

async function* stream({ system, history, message, pending }) {
  const python = process.env.ECOBOT_PYTHON || (existsSync(venv) ? venv : 'python');
  const worker = spawn(python, ['-u', 'website_worker.py'], {
    cwd: directory, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const lines = readline.createInterface({ input: worker.stdout, crlfDelay: Infinity });
  const closed = new Promise((resolve) => {
    worker.once('error', (error) => resolve(error));
    worker.once('close', (code) => resolve(code));
  });
  worker.stdin.on('error', () => worker.kill());
  const send = (value) => worker.stdin.write(JSON.stringify(value) + '\n');
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    lines.close();
    worker.kill();
  }, 300000);
  try {
    const categories = Object.fromEntries(ACTIVITY_TYPES.map((a) => [a.slug, Object.keys(a.subTypes)]));
    send({ system, history, message, categories, today: todayKey() });
    for await (const line of lines) {
      const event = JSON.parse(line);
      if (event.reply?.trim()) { yield event.reply; return; }
      if (!event.tool) throw new Error('EcoBot belum menghasilkan jawaban');
      try {
        send({ result: await executeTool(pending, event) });
      } catch (error) {
        if (error.name === 'ZodError' || error.status === 400 || error.status === 422) {
          send({ error: error.details?.fields || 'Input kalkulator tidak valid' });
        } else throw error;
      }
    }
    if (timedOut) throw new Error('EcoBot melewati batas waktu');
    const reason = await closed;
    throw new Error(`Proses EcoBot berhenti: ${reason}`);
  } finally {
    clearTimeout(timer);
    lines.close();
    worker.stdin.end();
    worker.kill();
  }
}

module.exports = { name: 'ecobot', isConfigured: () => true, stream };
