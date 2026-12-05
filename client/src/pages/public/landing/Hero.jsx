import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Calculator, TrendingUp, ChevronsDown } from 'lucide-react';
import { Button } from '../../../components/common/Button';
import { LeafMark } from '../../../components/common/Logo';
import { Emi } from '../../../components/emi/Emi';
import { SiAsap } from '../../../components/emi/SiAsap';
import { Speech } from '../../../components/emi/Speech';
import { useSpeech } from '../../../components/emi/useLook';
import { useLang } from '../../../context/LangContext';
import { SplitText } from '../../../motion/Reveal';
import { Magnetic } from '../../../motion/Interactive';
import { useDepth, useFinePointer, usePointerField } from '../../../motion/hooks';
import { ease } from '../../../motion';

const CONTAINER = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const GLASS = 'flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-2 text-sm font-semibold text-white shadow-lift backdrop-blur-md';

// Pastikan kalimat judul berakhir dengan tanda seru (aman untuk id/en, tidak menggandakan "!").
const withBang = (text = '') => (/[!！]\s*$/.test(text) ? text.trim() : `${text.trim().replace(/[\s.,;:…]+$/, '')}!`);

function Chip({ icon: Icon, label, className, style, delay }) {
  const reduce = useReducedMotion();
  return (
    <motion.div style={style} className={`absolute ${className}`}>
      <motion.div initial={reduce ? false : { opacity: 0, scale: 0.5, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ ...ease.bouncy, delay }}>
        <span className={`${GLASS} animate-floaty motion-reduce:animate-none`} style={{ animationDelay: `${-delay}s` }}><Icon className="h-4 w-4" aria-hidden />{label}</span>
      </motion.div>
    </motion.div>
  );
}

// Desktop stage: Emi on a morphing pedestal, Si Asap drifting in, glass chips at different depths.
function Cast({ mx, my, y }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const back = useDepth(mx, my, -26);
  const mid = useDepth(mx, my, 20);
  const front = useDepth(mx, my, 44);
  const [emiSays, emiSay] = useSpeech([t('emi.say1'), t('emi.say2'), t('emi.say3')]);
  const [asapSays, asapSay] = useSpeech([t('asap.say1'), t('asap.say2')]);
  return (
    <motion.div style={{ y }} className="relative mx-auto hidden h-[27rem] w-full max-w-md lg:block" data-testid="landing-hero-cast">
      <motion.div style={back} className="absolute inset-x-8 bottom-2 top-16">
        <div className="h-full w-full animate-blob motion-reduce:animate-none border border-white/25 bg-white/10 backdrop-blur-[3px]" />
      </motion.div>
      <motion.div style={back} className="absolute right-0 top-0">
        <Speech text={asapSays} className="right-full top-6 mr-1" testId="hero-asap-speech" />
        <motion.div initial={reduce ? false : { x: 180, y: -40, opacity: 0, scale: 0.6 }} animate={{ x: 0, y: 0, opacity: 1, scale: 1 }} transition={{ duration: 1.8, delay: 1.5, ease: ease.expo }}>
          <SiAsap level={0.78} size={176} interactive onPoke={asapSay} testId="hero-si-asap" />
        </motion.div>
      </motion.div>
      <motion.div style={mid} className="absolute inset-x-0 bottom-6 flex justify-center">
        <div className="relative">
          <Speech text={emiSays} className="bottom-full left-1/2 mb-2" testId="hero-emi-speech" />
          <Emi mood="wave" size={236} interactive entrance delay={1.05} onPoke={emiSay} testId="hero-emi" />
        </div>
      </motion.div>
      <Chip icon={Calculator} label={t('landing.f1')} className="left-0 top-24" style={front} delay={1.9} />
      <Chip icon={TrendingUp} label={t('landing.f4')} className="bottom-24 right-0" style={front} delay={2.15} />
    </motion.div>
  );
}

export function Hero() {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const castY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const { mx, my, handlers } = usePointerField(!reduce && fine);

  return (
    <section ref={ref} id="beranda" className="relative isolate overflow-hidden" {...handlers}>
      <motion.div className="absolute inset-0 -z-20" style={reduce ? undefined : { y: bgY }}>
        <motion.img src="/assets/hero-city.jpg" srcSet="/assets/hero-city-sm.jpg 900w, /assets/hero-city.jpg 1440w" sizes="100vw"
          alt="Kota hijau di tepi air dengan pohon sakura" fetchpriority="high" className="h-full w-full object-cover object-[60%_center]"
          initial={reduce ? false : { scale: 1.22 }} animate={{ scale: 1.04 }} transition={{ duration: 2.8, ease: ease.expo }} />
      </motion.div>
      {/* Layer blur halus terpisah: hanya di sisi teks (mask), wallpaper tetap tajam di sisi ilustrasi. */}
      <div className="pointer-events-none absolute inset-0 -z-[15] backdrop-blur-[3px] [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_55%,transparent_100%)] [mask-image:linear-gradient(to_bottom,#000_0%,#000_55%,transparent_100%)] lg:[-webkit-mask-image:linear-gradient(to_right,#000_0%,#000_45%,transparent_75%)] lg:[mask-image:linear-gradient(to_right,#000_0%,#000_45%,transparent_75%)]" aria-hidden />
      {/* Overlay kontras: gradient arah baca + penggelap bawah agar chip/scroll cue terbaca. */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/80 via-ink/55 to-ink/35 lg:bg-gradient-to-r lg:from-ink/85 lg:via-ink/50 lg:to-ink/10" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-ink/45 to-transparent" aria-hidden />
      {!reduce && <motion.div className="pointer-events-none absolute inset-0 z-30 origin-top bg-ink" initial={{ scaleY: 1 }} animate={{ scaleY: 0 }} transition={{ duration: 1.1, ease: ease.inOut }} aria-hidden />}

      <div className={`${CONTAINER} grid min-h-[38rem] items-center gap-8 pb-36 pt-16 sm:min-h-[40rem] sm:pb-28 lg:min-h-[44rem] lg:grid-cols-[1.15fr_0.85fr] lg:pb-24`}>
        <motion.div style={reduce ? undefined : { y: textY, opacity: fade }} className="relative z-10 max-w-[34rem] lg:max-w-[38rem]">
          <motion.p initial={reduce ? false : { opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, delay: 0.7, ease: ease.expo }}
            className={`${GLASS} mb-6 w-max`}><LeafMark className="h-4 w-4" />{t('story.title')}</motion.p>
          <h1 className="font-display text-[2.35rem] font-extrabold leading-[1.1] tracking-[-0.025em] text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.35)] [text-wrap:balance] min-[400px]:text-[2.7rem] sm:text-[3.5rem] lg:text-[3.9rem] xl:text-[4.2rem]" data-testid="landing-hero-title">
            <SplitText text={t('landing.title1')} className="block" inView={false} delay={0.75} />
            <SplitText text={t('landing.title2')} className="block text-burnt" inView={false} delay={0.9} />
            <SplitText text={withBang(t('landing.title3'))} className="block" inView={false} delay={1.05} />
          </h1>
          <motion.span aria-hidden initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, delay: 1.25, ease: ease.expo }}
            className="mt-6 block h-1 w-16 origin-left rounded-full bg-burnt" />
          <motion.p initial={reduce ? false : { opacity: 0, y: 20, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 1, delay: 1.35, ease: ease.expo }}
            className="mt-5 max-w-md text-base font-medium leading-relaxed text-white/90 [text-shadow:0_1px_14px_rgb(0_0_0/0.4)] sm:text-lg sm:leading-8">{t('landing.subtitle')}</motion.p>
          <motion.div initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 1.55, ease: ease.expo }} className="mt-8 flex flex-wrap items-center gap-3">
            <Magnetic><Button size="lg" to="/register" iconRight={ArrowRight} data-testid="landing-hero-cta">{t('landing.cta')}</Button></Magnetic>
            <a href="#cara-kerja" data-testid="landing-hero-secondary" className="rounded-full border border-white/40 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-[background-color,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-white hover:bg-white/15 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ink motion-reduce:transition-none motion-reduce:hover:translate-y-0">{t('landing.ctaSecondary')}</a>
          </motion.div>
        </motion.div>
        <Cast mx={mx} my={my} y={reduce ? 0 : castY} />
      </div>

      <div className="absolute bottom-10 right-4 z-10 lg:hidden"><Emi mood="wave" size={104} interactive entrance delay={1.2} testId="hero-emi-mobile" /></div>
      <motion.div style={reduce ? undefined : { opacity: fade }} className="absolute bottom-12 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 text-white/80 sm:flex" aria-hidden>
        <span className="text-[11px] font-semibold uppercase tracking-[0.1em]">{t('landing.scroll')}</span>
        <ChevronsDown className="h-5 w-5 animate-cue motion-reduce:animate-none" />
      </motion.div>
    </section>
  );
}

// Kinetic strip that ties the hero to the story below.
export function Marquee() {
  const { t } = useLang();
  const words = t('landing.marquee').split('·').map((w) => w.trim());
  const row = [...words, ...words, ...words];
  return (
    <div className="relative z-10 -mt-7 overflow-hidden py-2" aria-hidden data-testid="landing-marquee">
      <div className="-rotate-1 scale-x-105 bg-ink py-3.5 text-cream shadow-lift">
        <div className="flex w-max animate-marquee whitespace-nowrap">
          {[0, 1].map((k) => (
            <div key={k} className="flex">
              {row.map((w, i) => <span key={i} className="flex items-center gap-8 pr-8 font-display text-xl font-semibold tracking-tight sm:text-2xl">{w}<LeafMark className="h-5 w-5" /></span>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
