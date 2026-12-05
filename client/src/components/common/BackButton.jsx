import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLang } from '../../context/LangContext';

const LABEL = { id: 'Kembali', en: 'Back' };

// Ada entri riwayat milik aplikasi ini? React Router (v6) menyimpan `idx` di history.state;
// idx > 0 berarti pengguna sampai di sini lewat navigasi di dalam SPA, bukan buka langsung.
// Jika dialihkan oleh route guard (state.from), mundur berisiko memantul balik ke /login,
// jadi dipaksa ke fallback.
export function canGoBack(location) {
  if (location?.state?.from) return false;
  if (typeof window === 'undefined') return false;
  const idx = window.history.state?.idx;
  return typeof idx === 'number' && idx > 0;
}

/**
 * Tombol "← Kembali" untuk halaman auth. Ditaruh sebagai elemen biasa (bukan absolut) di dalam
 * AuthShell, tepat di bawah tombol Google, sehingga tidak bisa menabrak logo/judul.
 */
export function BackButton({ fallback = '/', className = '', testId = 'auth-back-button' }) {
  const { lang } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const label = LABEL[lang] || LABEL.id;

  const onClick = () => {
    if (canGoBack(location)) navigate(-1);
    else navigate(fallback, { replace: true });
  };

  return (
    <div className="mt-3 w-full">
      <button
        type="button"
        onClick={onClick}
        data-testid={testId}
        className={`group flex h-12 w-full items-center justify-center gap-2 rounded-full border border-ink/10 bg-white/70 px-4 text-sm font-semibold text-ink/80 transition-[background-color,border-color,color,transform] duration-200 hover:border-terracotta/40 hover:bg-white hover:text-ink active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:active:scale-100 ${className}`}
      >
        <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" aria-hidden />
        <span>{label}</span>
      </button>
    </div>
  );
}
