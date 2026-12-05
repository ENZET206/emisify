import { NavLink } from 'react-router-dom';
import { Home, Calculator, Search, UserRound, Footprints, History, Flag, Sparkles } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { motion } from 'framer-motion';
import { Logo } from '../common/Logo';
import { ease } from '../../motion';

export const MAIN_NAV = [
  { to: '/dashboard', key: 'nav.dashboard', icon: Home, id: 'dashboard' },
  { to: '/calculator', key: 'nav.calculator', icon: Calculator, id: 'calculator' },
  { to: '/impact', key: 'nav.impact', icon: Search, id: 'impact' },
  { to: '/progress', key: 'nav.progress', icon: UserRound, id: 'progress' },
  { to: '/recommendations', key: 'nav.actions', icon: Footprints, id: 'actions' },
];
export const MORE_NAV = [
  { to: '/history', key: 'nav.history', icon: History, id: 'history' },
  { to: '/challenges', key: 'nav.challenges', icon: Flag, id: 'challenges' },
  { to: '/ask-ai', key: 'nav.ai', icon: Sparkles, id: 'ask-ai' },
];

function Item({ item, onNavigate, scope }) {
  const { t } = useLang();
  return (
    <NavLink to={item.to} onClick={onNavigate} data-testid={`sidebar-nav-${item.id}`}
      className={({ isActive }) => `group relative flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-semibold transition-colors duration-200 ${isActive ? 'text-terracotta' : 'text-ink/80 hover:bg-soft/50 hover:text-ink'}`}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId={`nav-active-${scope}`} className="absolute inset-0 rounded-2xl bg-soft shadow-soft" transition={ease.spring} aria-hidden />}
          <item.icon className="relative h-[18px] w-[18px] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" aria-hidden />
          <span className="relative transition-transform duration-300 group-hover:translate-x-0.5">{t(item.key)}</span>
        </>
      )}
    </NavLink>
  );
}
export function SidebarContent({ onNavigate, scope = 'desk' }) {
  const { t } = useLang();
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-6 pb-8 pt-7 [@media(max-height:800px)]:pb-4 [@media(max-height:800px)]:pt-5 [@media(max-height:680px)]:pb-2 [@media(max-height:680px)]:pt-4">
        <Logo to="/dashboard" />
      </div>

      {/* Menu: scroll sendiri hanya kalau benar-benar tidak muat */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <nav aria-label={t('nav.mainGroup')} className="space-y-1 px-4 [@media(max-height:680px)]:space-y-0.5">
          {MAIN_NAV.map((i) => <Item key={i.to} item={i} onNavigate={onNavigate} scope={scope} />)}
        </nav>
        <p className="label-sm mb-2 mt-8 px-8 [@media(max-height:800px)]:mt-4 [@media(max-height:800px)]:mb-1 [@media(max-height:680px)]:mt-3">{t('nav.moreGroup')}</p>
        <nav aria-label={t('nav.moreGroup')} className="space-y-1 px-4 [@media(max-height:680px)]:space-y-0.5">
          {MORE_NAV.map((i) => <Item key={i.to} item={i} onNavigate={onNavigate} scope={scope} />)}
        </nav>
      </div>

      {/* Kartu hijau: selalu tampil, mengecil di layar pendek */}
      <div className="relative mx-4 mb-6 mt-3 shrink-0 overflow-hidden rounded-leaf bg-forest p-5 text-white [@media(max-height:800px)]:mb-4 [@media(max-height:800px)]:p-4 [@media(max-height:680px)]:mb-3 [@media(max-height:680px)]:p-3">
        <img src="/assets/tree.png" alt="" className="absolute -bottom-3 -right-3 h-20 w-20 origin-bottom animate-sway opacity-90 [@media(max-height:800px)]:h-16 [@media(max-height:800px)]:w-16 [@media(max-height:680px)]:h-12 [@media(max-height:680px)]:w-12" />
        <p className="max-w-[9rem] text-sm font-semibold leading-snug [@media(max-height:800px)]:max-w-[8rem] [@media(max-height:800px)]:text-xs">{t('brand.tagline')}</p>
      </div>
    </div>
  );
}
export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-brown/10 bg-peach/80 lg:block" data-testid="desktop-sidebar">
      <SidebarContent />
    </aside>
  );
}
