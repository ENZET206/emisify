import { render, screen, cleanup, waitFor, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { LangProvider } from './real/src/context/LangContext';
import { AuthProvider } from './real/src/context/AuthContext';
import { ToastProvider } from './real/src/context/ToastContext';
import { CalculatorProvider } from './real/src/context/CalculatorContext';
import AppRoutes from './real/src/routes/AppRoutes';

const L = (id, en = id) => ({ id, en });
const DASH = {
  hasData: true, thisMonthKg: 120.5, changePct: -8, equivalentTreesMonth: 3,
  target: { kg: 150, usedPct: 80, remainingKg: 29.5, overKg: 0 },
  byActivity: [{ type: 'VEHICLE', slug: 'transport', label: L('Transportasi', 'Transport'), icon: 'car', kg: 70, pct: 58 }, { type: 'ENERGY', slug: 'electricity', label: L('Listrik', 'Electricity'), icon: 'zap', kg: 50.5, pct: 42 }],
  recommendation: { id: 7, content: { id: { title: 'Naik bus', summary: 'hemat' }, en: { title: 'Take the bus', summary: 'saves' } } },
  recent: [{ id: 11, icon: 'car', activityType: 'VEHICLE', itemName: L('Motor', 'Motorbike'), activityDate: '2026-12-01', resultKg: 4.2 }],
  monthly: [{ month: '2026-10', kg: 90 }, { month: '2026-11', kg: 120 }], daily: [{ day: '2026-12-01', kg: 4 }, { day: '2026-12-02', kg: 5 }],
  activeChallenges: [{ id: 1, content: { id: { title: 'Bebas Motor' }, en: { title: 'Bike week' } }, progress: 2, target: 5 }],
};
const calls = [];
const respond = (data) => Promise.resolve({ ok: true, status: 200, body: null, json: async () => ({ success: true, data }) });
const fail = () => Promise.resolve({ ok: false, status: 500, body: null, json: async () => ({ success: false, error: { code: 'X' } }) });
globalThis.fetch = (url, opts = {}) => {
  const p = String(url).replace(/^.*\/api/, '').split('?')[0];
  calls.push({ p, method: opts.method || 'GET', body: opts.body });
  switch (p) {
    case '/auth/session': return respond({ user: { id: 1, name: 'Hairul Nazuwan', email: 'h@x.id' } });
    case '/dashboard/summary': return respond(DASH);
    case '/activities/categories': return respond({ activities: [{ slug: 'transport', type: 'VEHICLE', icon: 'car', label: L('Transportasi', 'Transport'), desc: L('Perjalanan', 'Trips') }] });
    case '/impact': return respond({ totalKg: 0, categories: [], top: [] });
    case '/progress': return respond({ completionPct: 50, actionsCompleted: 1, actionsStarted: 2, actions: [], achievements: [], reductionKg: 3, treesEquivalentMonth: 1 });
    case '/recommendations': return respond({ items: [] });
    case '/ai/history': return respond({ messages: [] });
    case '/ai/status': return respond({ mode: 'demo' });
    case '/ai/chat': return fail();
    default: return respond({ items: [], summary: {}, history: [] });
  }
};

const Loc = () => { const l = useLocation(); return <div data-testid="loc">{l.pathname}</div>; };
const Tree = ({ at, lang }) => {
  if (lang) localStorage.setItem('emisify_lang', lang); else localStorage.removeItem('emisify_lang');
  return (
    <MemoryRouter initialEntries={[at]}>
      <LangProvider><ToastProvider><AuthProvider><CalculatorProvider>
        <MotionConfig reducedMotion="user"><Loc /><AppRoutes /></MotionConfig>
      </CalculatorProvider></AuthProvider></ToastProvider></LangProvider>
    </MemoryRouter>
  );
};
const open = async (at, lang) => { render(<Tree at={at} lang={lang} />); await screen.findByTestId('mobile-bottom-nav'); };
const loc = () => screen.getByTestId('loc').textContent;
const scrollTo = async (y) => { await act(async () => { Object.defineProperty(window, 'scrollY', { value: y, configurable: true }); window.dispatchEvent(new Event('scroll')); await new Promise((r) => setTimeout(r, 40)); }); };
beforeEach(() => { cleanup(); calls.length = 0; localStorage.clear(); Object.defineProperty(window, 'scrollY', { value: 0, configurable: true }); });

const MAIN = ['/dashboard', '/calculator', '/impact', '/progress', '/recommendations'];

test('pill tampil di semua 5 halaman utama, label ID, link ke /ask-ai, berada di dock tepat di atas bottom nav', async () => {
  for (const p of MAIN) {
    cleanup(); await open(p);
    const pill = await screen.findByTestId('ai-pill');
    expect(pill.textContent).toContain('Tanya AI Emisify');
    expect(pill.getAttribute('href')).toBe('/ask-ai');
    expect(pill.getAttribute('aria-label')).toBe('Tanya AI Emisify');
    expect(pill.querySelector('svg')).toBeTruthy(); // ikon Sparkles
    const dock = screen.getByTestId('mobile-dock');
    expect(dock.className).toMatch(/\bfixed\b/); expect(dock.className).toMatch(/lg:hidden/);
    const nav = screen.getByTestId('mobile-bottom-nav');
    expect(dock.children[0]).toBe(pill); expect(dock.children[1]).toBe(nav); // pill menumpuk di atas nav
  }
});

test('lima menu bottom navigation + routing tetap utuh dan bisa diklik', async () => {
  await open('/dashboard');
  const nav = screen.getByTestId('mobile-bottom-nav');
  const links = within(nav).getAllByRole('link');
  expect(links.map((a) => a.getAttribute('href'))).toEqual(MAIN);
  expect(links.map((a) => a.textContent)).toEqual(['Beranda', 'Kalkulator', 'Dampak', 'Progres', 'Tindakan']);
  for (const p of ['/calculator', '/impact', '/progress', '/recommendations', '/dashboard']) {
    await userEvent.click(within(screen.getByTestId('mobile-bottom-nav')).getByTestId(`bottom-nav-${{ '/dashboard': 'dashboard', '/calculator': 'calculator', '/impact': 'impact', '/progress': 'progress', '/recommendations': 'actions' }[p]}`));
    await waitFor(() => expect(loc()).toBe(p));
    expect(screen.getByTestId('ai-pill')).toBeTruthy();
  }
  expect(screen.getByTestId('sidebar-nav-ask-ai').getAttribute('href')).toBe('/ask-ai'); // menu lama tetap ada
});

test('pill TIDAK tampil di /ask-ai, /history, detail rekomendasi', async () => {
  for (const p of ['/ask-ai', '/history', '/recommendations/7']) {
    cleanup(); await open(p);
    expect(screen.queryByTestId('ai-pill')).toBeNull();
    expect(screen.getByTestId('app-main').className).toMatch(/\bpb-32\b/);
  }
});

test('klik pill -> /ask-ai memakai AiChat yang sudah ada (tanpa prefill, tanpa panggilan chat)', async () => {
  await open('/dashboard');
  await userEvent.click(screen.getByTestId('ai-pill'));
  await waitFor(() => expect(loc()).toBe('/ask-ai'));
  expect(await screen.findByTestId('ai-chat')).toBeTruthy();
  expect(screen.getByTestId('ai-input').value).toBe('');
  expect(screen.queryByTestId('ai-pill')).toBeNull();
  expect(calls.filter((c) => c.p === '/ai/chat')).toHaveLength(0);
  expect(calls.some((c) => c.p === '/ai/history')).toBe(true); // integrasi backend asli dipakai
});

test('saran kontekstual: 3 chip inline per halaman, klik -> /ask-ai, terisi di input, TIDAK auto-kirim; kirim manual memakai endpoint /ai/chat asli', async () => {
  const expectPrompt = { '/dashboard': 'Kenapa emisiku bulan ini segini?', '/calculator': 'Aktivitas apa yang biasanya paling besar emisinya?', '/impact': 'Kategori mana yang sebaiknya kukurangi dulu?', '/progress': 'Bagaimana menaikkan progresku lebih cepat?', '/recommendations': 'Tindakan mana yang dampaknya paling besar?' };
  for (const p of MAIN) {
    cleanup(); calls.length = 0; await open(p);
    const box = await screen.findByTestId('ai-context-suggestions');
    expect(within(box).getAllByRole('button')).toHaveLength(3);
    expect(box.closest('[role="dialog"]')).toBeNull(); // bukan popup/modal
    await userEvent.click(within(box).getAllByRole('button')[0]);
    await waitFor(() => expect(loc()).toBe('/ask-ai'));
    const input = await screen.findByTestId('ai-input');
    expect(input.value).toBe(expectPrompt[p]);
    expect(calls.filter((c) => c.p === '/ai/chat')).toHaveLength(0);
  }
  await userEvent.click(screen.getByTestId('ai-send-button'));
  await waitFor(() => expect(calls.filter((c) => c.p === '/ai/chat')).toHaveLength(1));
  const body = JSON.parse(calls.find((c) => c.p === '/ai/chat').body);
  expect(body.message).toBe(expectPrompt['/recommendations']); expect(body.lang).toBe('id');
});

test('dashboard: saran hanya muncul saat data ada (tidak di state kosong)', async () => {
  const orig = DASH.hasData; DASH.hasData = false;
  try { await open('/dashboard'); await screen.findByTestId('dashboard-empty'); expect(screen.queryByTestId('ai-context-suggestions')).toBeNull(); expect(screen.getByTestId('ai-pill')).toBeTruthy(); }
  finally { DASH.hasData = orig; }
});

test('bahasa EN: label pill & saran ikut berganti', async () => {
  await open('/impact', 'en');
  expect((await screen.findByTestId('ai-pill')).textContent).toContain('Ask Emisify AI');
  expect(screen.getByTestId('ai-context-impact-1').textContent).toBe('What does kg CO₂e mean?');
  expect(screen.getByRole('group', { name: 'Ask Emi about this' })).toBeTruthy();
  await userEvent.click(screen.getByTestId('ai-context-impact-0'));
  await waitFor(() => expect(loc()).toBe('/ask-ai'));
  expect((await screen.findByTestId('ai-input')).value).toBe('Which category should I reduce first?');
});

test('scroll turun -> pill mengecil jadi ikon (aria-label tetap); scroll naik / puncak -> penuh lagi', async () => {
  await open('/progress');
  const label = () => screen.getByTestId('ai-pill-label').className;
  expect(label()).toMatch(/max-w-\[11rem\]/);
  await scrollTo(200); await waitFor(() => expect(label()).toMatch(/max-w-0/));
  expect(screen.getByTestId('ai-pill').getAttribute('aria-label')).toBe('Tanya AI Emisify');
  await scrollTo(120); await waitFor(() => expect(label()).toMatch(/max-w-\[11rem\]/));
  await scrollTo(300); await waitFor(() => expect(label()).toMatch(/max-w-0/));
  await scrollTo(0); await waitFor(() => expect(label()).toMatch(/max-w-\[11rem\]/));
});

test('pill menyingkir saat kolom teks fokus (tidak menutupi input/keyboard), kembali saat blur; checkbox tidak memicu', async () => {
  await open('/calculator');
  const inp = document.createElement('input'); inp.type = 'text'; document.body.appendChild(inp);
  const cb = document.createElement('input'); cb.type = 'checkbox'; document.body.appendChild(cb);
  act(() => cb.focus()); expect(screen.queryByTestId('ai-pill')).toBeTruthy();
  act(() => inp.focus()); await waitFor(() => expect(screen.queryByTestId('ai-pill')).toBeNull());
  act(() => inp.blur()); await waitFor(() => expect(screen.queryByTestId('ai-pill')).toBeTruthy());
});

test('tidak menutupi konten: padding bawah main memperhitungkan pill + safe-area; dock tidak menangkap pointer di luar kontrolnya', async () => {
  await open('/dashboard');
  expect(screen.getByTestId('app-main').className).toContain('pb-[calc(10.5rem+env(safe-area-inset-bottom))]');
  const dock = screen.getByTestId('mobile-dock');
  expect(dock.className).toMatch(/pointer-events-none/);
  expect(screen.getByTestId('ai-pill').className).toMatch(/pointer-events-auto/);
  expect(screen.getByTestId('mobile-bottom-nav').className).toMatch(/pointer-events-auto/);
  expect(screen.getByTestId('mobile-bottom-nav').getAttribute('style')).toContain('env(safe-area-inset-bottom)');
  expect(screen.getByTestId('ai-pill').className).toMatch(/\bh-12\b/); // 48px >= 44px
});

test('reduced-motion: titik isyarat memakai motion-reduce:animate-none; hint berhenti setelah pill ditekan (tersimpan)', async () => {
  await open('/impact');
  expect(screen.getByTestId('ai-pill-hint').innerHTML).toContain('motion-reduce:animate-none');
  await userEvent.click(screen.getByTestId('ai-pill'));
  expect(localStorage.getItem('emisify_ai_pill_seen')).toBe('1');
  cleanup(); await open('/impact');
  expect(screen.queryByTestId('ai-pill-hint')).toBeNull();
});

test('dashboard mobile: touch target >= 44px (Pills, lihat semua, tantangan, ubah target), chart proporsional', async () => {
  await open('/dashboard');
  const trend = await screen.findByTestId('dashboard-trend-chart');
  expect(trend.className).toMatch(/\bh-52\b/); expect(trend.className).toMatch(/sm:h-56/);
  for (const id of ['dashboard-trend-toggle-monthly', 'dashboard-trend-toggle-daily']) expect(screen.getByTestId(id).className).toMatch(/min-h-11/);
  for (const id of ['dashboard-see-history', 'dashboard-challenges-link', 'target-edit-button']) expect(screen.getByTestId(id).className).toMatch(/min-h-11/);
  expect(screen.getByTestId('ai-context-suggestions').querySelector('button').className).toMatch(/min-h-11/);
  await userEvent.click(screen.getByTestId('dashboard-trend-toggle-daily')); // toggle chart harian tetap jalan
  expect(screen.getByTestId('dashboard-trend-toggle-daily').getAttribute('aria-selected')).toBe('true');
  expect(screen.getByTestId('app-main').closest('.min-h-dvh').className).toMatch(/overflow-x-clip/);
});

test('regresi: dashboard, kalkulator, rekomendasi tetap render konten asli', async () => {
  await open('/dashboard');
  expect(await screen.findByTestId('dashboard-summary-hero')).toBeTruthy();
  expect(screen.getByTestId('dashboard-recommendation')).toBeTruthy();
  expect(screen.getByTestId('dashboard-recent-11')).toBeTruthy();
  cleanup(); await open('/calculator');
  expect(await screen.findByTestId('activity-option-transport')).toBeTruthy();
  cleanup(); await open('/recommendations');
  expect(await screen.findByTestId('recommendations-empty')).toBeTruthy();
});
