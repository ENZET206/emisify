import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { Logo } from '../common/Logo';
import { Button } from '../common/Button';
import { LangToggle } from './LangToggle';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';
import { Reveal, Stagger, StaggerItem } from '../../motion/Reveal';
import { ease } from '../../motion';

const LINKS = [['#beranda', 'nav.home'], ['#fitur', 'nav.features'], ['#tentang', 'nav.about']];

// Marks the section currently crossing the middle of the viewport.
function useActiveSection() {
  const [active, setActive] = useState('beranda');
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-40% 0px -55% 0px' });
    LINKS.forEach(([href]) => { const el = document.getElementById(href.slice(1)); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return active;
}

export function PublicNavbar() {
  const { t } = useLang();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const active = useActiveSection();
  const { scrollY } = useScroll();
  // Hides while reading downwards, returns on the first upward scroll.
  useMotionValueEvent(scrollY, 'change', (v) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(v > prev && v > 200 && !open);
    setScrolled(v > 24);
  });

  return (
    <motion.header initial={false} animate={{ y: hidden ? '-100%' : '0%' }} transition={{ duration: 0.5, ease: ease.expo }} data-testid="landing-navbar"
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-300 ${scrolled ? 'border-brown/10 bg-soft/85 shadow-soft' : 'border-transparent bg-soft/95'}`}>
      <div className={`mx-auto flex max-w-6xl items-center gap-6 px-5 transition-[height] duration-300 sm:px-8 ${scrolled ? 'h-14 sm:h-16' : 'h-16 sm:h-20'}`}>
        <Logo />
        <nav className="mx-auto hidden items-center gap-2 md:flex" aria-label={t('nav.mainGroup')}>
          {LINKS.map(([href, key]) => {
            const on = active === href.slice(1);
            return (
              <a key={href} href={href} data-testid={`landing-nav-${href.slice(1)}`} aria-current={on ? 'true' : undefined}
                className={`relative rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-300 hover:text-terracotta ${on ? 'text-terracotta' : 'text-ink/70'}`}>
                {on && <motion.span layoutId="landing-nav-pill" className="absolute inset-0 rounded-full bg-peach/70" transition={ease.spring} />}
                <span className="relative">{t(key)}</span>
              </a>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <LangToggle className="hidden sm:inline-flex" />
          {user ? (
            <Button size="sm" to="/dashboard" data-testid="landing-dashboard-button">{t('nav.dashboard')}</Button>
          ) : (
            <>
              <Button size="sm" variant="outline" to="/login" className="hidden sm:inline-flex" data-testid="landing-login-button">{t('nav.login')}</Button>
              <Button size="sm" to="/register" data-testid="landing-register-button">{t('nav.register')}</Button>
            </>
          )}
          <button type="button" className="rounded-full p-2 hover:bg-peach/60 md:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t(open ? 'nav.closeMenu' : 'nav.menu')} data-testid="landing-menu-button">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={open ? 'x' : 'm'} className="block" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: ease.expo }}
            className="overflow-hidden border-t border-brown/10 bg-soft md:hidden" data-testid="landing-mobile-menu">
            <motion.div className="px-5 pb-5 pt-2" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } } }}>
              {LINKS.map(([href, key]) => (
                <motion.a key={href} href={href} onClick={() => setOpen(false)} variants={{ hidden: { opacity: 0, x: -18 }, show: { opacity: 1, x: 0 } }}
                  className="block rounded-2xl px-3 py-3 font-semibold hover:bg-peach/50">{t(key)}</motion.a>
              ))}
              <div className="mt-2 flex items-center gap-2"><LangToggle />{!user && <Link to="/login" className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold">{t('nav.login')}</Link>}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

const FOOT = 'relative inline-block transition-colors hover:text-terracotta after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-terracotta after:transition-transform after:duration-300 hover:after:scale-x-100';

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="border-t border-brown/10 bg-cream" data-testid="landing-footer">
      <Stagger className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]" amount={0.3}>
        <StaggerItem>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">{t('brand.tagline')}</p>
        </StaggerItem>
        <StaggerItem>
          <h3 className="mb-3 text-sm font-bold">{t('footer.nav')}</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li><a href="#beranda" className={FOOT}>{t('nav.home')}</a></li>
            <li><a href="#fitur" className={FOOT}>{t('nav.features')}</a></li>
            <li><a href="#tentang" className={FOOT}>{t('nav.about')}</a></li>
          </ul>
        </StaggerItem>
        <StaggerItem>
          <h3 className="mb-3 text-sm font-bold">{t('footer.support')}</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li><a href="#cara-kerja" className={FOOT}>{t('footer.howItWorks')}</a></li>
            <li><a href="#asumsi" className={FOOT}>{t('footer.factors')}</a></li>
            <li>{t('footer.privacy')}</li>
          </ul>
        </StaggerItem>
      </Stagger>
      <Reveal amount={0.6} className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-brown/10 px-5 py-5 text-xs text-terracotta sm:flex-row sm:justify-between sm:px-8">
        <span>{t('footer.rights')}</span><span>{t('footer.together')}</span>
      </Reveal>
    </footer>
  );
}
