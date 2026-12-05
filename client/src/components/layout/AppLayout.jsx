import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { ease } from '../../motion';
import { PageTransition } from '../../motion/PageTransition';
import { RouteFallback } from '../../routes/RouteFallback';
import { Sidebar, SidebarContent, MAIN_NAV } from './Sidebar';
import { Topbar } from './Topbar';
import { LangToggle } from './LangToggle';
import { useLang } from '../../context/LangContext';
import { AskAiPill } from '../ai/AskAiPill';

// Halaman yang sudah punya AI/UI sendiri di dasar layar: pill disembunyikan agar tidak menumpuk.
export const hidesAiPill = (pathname) => pathname === '/ask-ai' || pathname === '/history' || /^\/recommendations\/[^/]+/.test(pathname);

// Dock fixed: pill AI (opsional) menumpuk tepat di atas bottom nav, sehingga posisi & safe-area selalu mengikuti nav.
function MobileNav({ showAi }) {
  const { t } = useLang();
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-30 flex flex-col items-end gap-2 lg:hidden" data-testid="mobile-dock">
      {showAi && <AskAiPill />}
      <nav aria-label={t('nav.mainGroup')} data-testid="mobile-bottom-nav"
        className="pointer-events-auto flex w-full justify-between rounded-[1.75rem] border border-brown/10 bg-white/95 px-2 py-1.5 shadow-lift backdrop-blur-md" style={{ paddingBottom: 'max(.375rem, env(safe-area-inset-bottom))' }}>
        {MAIN_NAV.map((i) => (
          <NavLink key={i.to} to={i.to} data-testid={`bottom-nav-${i.id}`}
            className={({ isActive }) => `relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-semibold transition-colors active:scale-95 ${isActive ? 'text-terracotta' : 'text-muted'}`}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="bottom-nav-active" className="absolute inset-0 rounded-2xl bg-peach/70" transition={ease.spring} aria-hidden />}
                <motion.span className="relative" animate={{ y: isActive ? -2 : 0, scale: isActive ? 1.12 : 1 }} transition={ease.bouncy}><i.icon className="h-5 w-5" aria-hidden /></motion.span>
                <span className="relative truncate">{t(i.key)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Drawer({ open, onClose }) {
  const { t } = useLang();
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.mainGroup')} data-testid="mobile-drawer">
          <motion.div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          <motion.div className="absolute inset-y-0 left-0 w-[82%] max-w-xs overflow-y-auto bg-peach shadow-lift"
            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
            <button type="button" onClick={onClose} aria-label={t('nav.closeMenu')} data-testid="mobile-drawer-close" className="absolute right-3 top-6 z-10 rounded-full p-2 transition-transform duration-300 hover:rotate-90 hover:bg-soft/60"><X className="h-5 w-5" /></button>
            <SidebarContent onNavigate={onClose} scope="drawer" />
            <div className="px-6 pb-6"><LangToggle /></div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const showAi = !hidesAiPill(pathname);
  return (
    <div className="min-h-dvh overflow-x-clip bg-soft">
      <Sidebar />
      <Drawer open={drawer} onClose={() => setDrawer(false)} />
      <div className="lg:pl-72">
        <Topbar onMenu={() => setDrawer(true)} />
        <main className={`relative mx-auto max-w-6xl px-4 pt-6 sm:px-8 sm:pt-10 lg:pb-16 ${showAi ? 'pb-[calc(10.5rem+env(safe-area-inset-bottom))]' : 'pb-32'}`} data-testid="app-main">
          <div className="pointer-events-none absolute -top-10 right-0 -z-0 h-64 w-64 animate-blob bg-peach/50 blur-3xl" aria-hidden />
          <div className="relative"><Suspense fallback={<RouteFallback />}><PageTransition><Outlet /></PageTransition></Suspense></div>
        </main>
      </div>
      <MobileNav showAi={showAi} />
    </div>
  );
}
