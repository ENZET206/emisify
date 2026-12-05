import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useLang } from '../../context/LangContext';

// Kunci i18n pertanyaan per halaman utama. Dikirim ke AI Chat yang sudah ada lewat route state (tanpa auto-kirim).
const KEYS = {
  dashboard: ['ai.ctx.dashboard1', 'ai.ctx.dashboard2', 'ai.ctx.dashboard3'],
  calculator: ['ai.ctx.calculator1', 'ai.ctx.calculator2', 'ai.ctx.calculator3'],
  impact: ['ai.ctx.impact1', 'ai.ctx.impact2', 'ai.ctx.impact3'],
  progress: ['ai.ctx.progress1', 'ai.ctx.progress2', 'ai.ctx.progress3'],
  actions: ['ai.ctx.actions1', 'ai.ctx.actions2', 'ai.ctx.actions3'],
};

/** Baris chip saran inline (bukan popup) di bawah judul halaman. Scroll horizontal di mobile, wrap di layar lebar. */
export function AiSuggestions({ page, className = '' }) {
  const { t } = useLang();
  const nav = useNavigate();
  const keys = KEYS[page];
  if (!keys) return null;
  return (
    <div className={`mt-4 ${className}`} role="group" aria-label={t('ai.ctxLabel')} data-testid="ai-context-suggestions">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-terracotta"><Sparkles className="h-3.5 w-3.5" aria-hidden />{t('ai.ctxLabel')}</p>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {keys.map((k, i) => (
          <button key={k} type="button" data-testid={`ai-context-${page}-${i}`} onClick={() => nav('/ask-ai', { state: { prompt: t(k) } })}
            className="min-h-11 shrink-0 whitespace-nowrap rounded-full border border-terracotta/25 bg-white px-4 text-[13px] font-semibold text-ink/85 shadow-soft transition-[background-color,border-color,transform] duration-200 hover:border-terracotta/50 hover:bg-peach/50 active:scale-[.97]">
            {t(k)}
          </button>
        ))}
      </div>
    </div>
  );
}
