import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useLang } from '../../context/LangContext';

const SEEN_KEY = 'emisify_ai_pill_seen';
const NON_TEXT = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file', 'color', 'image']);
const readSeen = () => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; } };
const writeSeen = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* storage tidak tersedia */ } };
const isTextField = (el) => !!el && ((el.tagName === 'INPUT' && !NON_TEXT.has(el.type)) || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

/**
 * Pill "Tanya AI Emisify" untuk mobile. Dirender di dalam dock fixed (AppLayout) tepat di atas bottom nav,
 * jadi posisi/safe-area mengikuti nav. Mengecil jadi ikon saat scroll ke bawah dan hilang saat mengetik.
 */
export function AskAiPill() {
  const { t } = useLang();
  const { pathname } = useLocation();
  const [compact, setCompact] = useState(false);
  const [typing, setTyping] = useState(false);
  const [hint, setHint] = useState(() => !readSeen());

  // Label menyusut saat scroll turun, kembali penuh saat scroll naik / di puncak halaman.
  useEffect(() => {
    setCompact(false);
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - last;
        if (y < 48) setCompact(false);
        else if (dy > 10) setCompact(true);
        else if (dy < -10) setCompact(false);
        if (Math.abs(dy) > 10 || y < 48) last = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  // Sembunyikan saat kolom teks fokus agar tidak menutupi input di atas keyboard virtual.
  useEffect(() => {
    const onIn = (e) => setTyping(isTextField(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => { document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut); };
  }, []);

  // Isyarat perhatian (titik berdenyut) hanya sebentar dan berhenti setelah pernah ditekan.
  useEffect(() => {
    if (!hint) return undefined;
    const id = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(id);
  }, [hint]);

  if (typing) return null;
  const label = t('ai.pill');
  return (
    <Link to="/ask-ai" onClick={() => { writeSeen(); setHint(false); }} aria-label={label} data-testid="ai-pill"
      className={`pointer-events-auto relative inline-flex h-12 items-center rounded-full bg-gradient-to-r from-terracotta to-brown text-[15px] font-bold text-white shadow-lift ring-1 ring-white/25 transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-terracotta ${compact ? 'px-3' : 'pl-3 pr-4'}`}>
      <Sparkles className="h-6 w-6 shrink-0" aria-hidden />
      <span data-testid="ai-pill-label" className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ${compact ? 'ml-0 max-w-0 opacity-0' : 'ml-2 max-w-[11rem] opacity-100'}`}>{label}</span>
      {hint && (
        <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3" aria-hidden data-testid="ai-pill-hint">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-peach opacity-75 motion-reduce:animate-none" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-peach ring-2 ring-terracotta" />
        </span>
      )}
    </Link>
  );
}
