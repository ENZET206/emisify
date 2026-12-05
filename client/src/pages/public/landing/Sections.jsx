import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Calculator, TreeDeciduous, Sparkles, TrendingUp, Leaf, UserRound, Globe2, Car, AirVent, Laptop, Info } from 'lucide-react';
import { Button } from '../../../components/common/Button';
import { Emi } from '../../../components/emi/Emi';
import { SiAsap } from '../../../components/emi/SiAsap';
import { Speech } from '../../../components/emi/Speech';
import { useSpeech } from '../../../components/emi/useLook';
import { useLang } from '../../../context/LangContext';
import { Reveal, SplitText, Stagger, StaggerItem } from '../../../motion/Reveal';
import { Magnetic, Tilt } from '../../../motion/Interactive';

const CONTAINER = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const CARD = 'rounded-[2rem] bg-cream p-6 shadow-soft sm:p-10';
const FEATURES = [
  [Calculator, 'landing.f1', 'landing.f1d', 'bg-peach text-terracotta', { opacity: 0, y: 60, rotate: -6 }],
  [TreeDeciduous, 'landing.f2', 'landing.f2d', 'bg-olive text-white', { opacity: 0, y: 90, rotate: 4 }],
  [Sparkles, 'landing.f3', 'landing.f3d', 'bg-peach text-terracotta', { opacity: 0, y: 70, rotate: -3 }],
  [TrendingUp, 'landing.f4', 'landing.f4d', 'bg-olive text-white', { opacity: 0, y: 100, rotate: 6 }],
];

function Tag({ children }) {
  return <span className="inline-flex rounded-full bg-peach px-3 py-1 text-xs font-bold text-terracotta">{children}</span>;
}

function SectionTitle({ title, accent = true, className = '' }) {
  return (
    <h2 className={`mt-4 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl ${className}`}>
      <SplitText text={title} />{accent && <> <SplitText text="Emisify" className="text-terracotta" delay={0.15} /></>}
    </h2>
  );
}

export function Features() {
  const { t } = useLang();
  return (
    <section id="fitur" className={`${CONTAINER} py-14 sm:py-20`}>
      <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-4" gap={0.11}>
        {FEATURES.map(([Icon, title, desc, tone, from], i) => (
          <StaggerItem key={title} from={from} spring>
            <Tilt className="h-full rounded-[1.75rem]" data-testid={`landing-feature-${i + 1}`}>
              <div className="group flex h-full flex-col items-center rounded-[1.75rem] border border-line/70 bg-white/80 px-3 py-7 text-center shadow-soft transition-shadow duration-300 hover:shadow-lift sm:px-5">
                <span className={`relative mb-4 grid h-14 w-14 place-items-center rounded-2xl shadow-soft ${tone}`}>
                  <span className="absolute inset-0 rounded-2xl bg-current opacity-0 group-hover:animate-ping-soft" aria-hidden />
                  <Icon className="relative h-6 w-6 group-hover:animate-wiggle" aria-hidden />
                </span>
                <h3 className="text-base font-bold sm:text-lg">{t(title)}</h3>
                <p className="mt-1 text-sm text-muted">{t(desc)}</p>
              </div>
            </Tilt>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

function ParallaxImage({ src, alt, kind }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-9%', '9%']);
  return (
    <Reveal kind={kind} duration={1.3} className="rounded-[1.5rem] shadow-soft">
      <div ref={ref} className="group overflow-hidden rounded-[1.5rem]">
        <motion.img src={src} alt={alt} loading="lazy" style={reduce ? undefined : { y, scale: 1.2 }} className="aspect-[16/9] w-full object-cover" />
      </div>
    </Reveal>
  );
}

export function Split({ id, tag, title, body, img, alt, reverse }) {
  return (
    <section id={id} className={`${CONTAINER} py-3 sm:py-4`}>
      <div className={`${CARD} relative grid items-center gap-8 overflow-hidden lg:gap-12 ${reverse ? 'lg:grid-cols-[1.25fr_1fr]' : 'lg:grid-cols-[1fr_1.25fr]'}`}>
        <div className={`pointer-events-none absolute h-56 w-56 animate-blob bg-peach/60 blur-xl ${reverse ? '-right-16 -top-16' : '-left-16 -bottom-16'}`} aria-hidden />
        <Reveal kind={reverse ? 'right' : 'left'} className={`relative ${reverse ? 'lg:order-2' : ''}`}>
          <Tag>{tag}</Tag>
          <SectionTitle title={title} />
          <p className="mt-4 text-base leading-relaxed text-ink/80 sm:text-lg">{body}</p>
        </Reveal>
        <ParallaxImage src={img} alt={alt} kind={reverse ? 'clipLeft' : 'clipRight'} />
      </div>
    </section>
  );
}

export function Benefits() {
  const { t } = useLang();
  const items = [[Leaf, 'landing.b1', 'bg-peach text-terracotta'], [UserRound, 'landing.b2', 'bg-olive text-white'], [Globe2, 'landing.b3', 'bg-peach text-terracotta']];
  return (
    <section className={`${CONTAINER} py-3 sm:py-4`}>
      <div className={`${CARD} grid items-center gap-8 lg:grid-cols-[1fr_1.25fr] lg:gap-12`}>
        <Reveal kind="left">
          <Tag>{t('landing.benefitTag')}</Tag>
          <SectionTitle title={t('landing.benefitTitle')} />
          <p className="mt-4 text-base leading-relaxed text-ink/80 sm:text-lg">{t('landing.benefitBody')}</p>
        </Reveal>
        <Stagger className="grid grid-cols-3 divide-x divide-brown/20 border-t border-brown/15 pt-6 lg:border-0 lg:pt-0" gap={0.16} amount={0.5}>
          {items.map(([Icon, key, tone], i) => (
            <StaggerItem key={key} from={{ opacity: 0, scale: 0.3, y: 20 }} spring className="flex flex-col items-center px-2 py-2 text-center">
              <span className={`relative mb-3 grid h-14 w-14 place-items-center rounded-full shadow-soft ${tone}`}>
                <span className="absolute inset-0 animate-ping-soft rounded-full bg-current" style={{ animationDelay: `${i * 0.8}s` }} aria-hidden />
                <Icon className="relative h-6 w-6" aria-hidden />
              </span>
              <p className="max-w-[7rem] text-sm font-bold leading-snug">{t(key)}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

export function Problem() {
  const { t } = useLang();
  const [says, say] = useSpeech([t('asap.say1'), t('asap.say2')]);
  const items = [[Car, 'landing.p1', { opacity: 0, x: 80, y: 30, rotate: -8 }], [AirVent, 'landing.p2', { opacity: 0, y: 60, rotate: 0 }], [Laptop, 'landing.p3', { opacity: 0, x: -80, y: 30, rotate: 8 }]];
  return (
    <section className={`${CONTAINER} py-3 sm:py-4`}>
      <div className={`${CARD} relative`}>
        <div className="absolute -top-8 right-4 sm:right-10">
          <Speech text={says} className="right-full top-6 mr-1" testId="problem-asap-speech" />
          <Reveal kind="scale" duration={1.1}><SiAsap level={0.85} size={104} interactive onPoke={say} testId="problem-si-asap" /></Reveal>
        </div>
        <Tag>{t('landing.problemTag')}</Tag>
        <SectionTitle title={t('landing.problemTitle')} accent={false} className="max-w-xl pr-24" />
        <Stagger className="mt-8 grid gap-4 md:grid-cols-3" gap={0.12} amount={0.35}>
          {items.map(([Icon, key, from]) => (
            <StaggerItem key={key} from={from} spring>
              <Tilt max={6} className="h-full rounded-[1.5rem]">
                <div className="group flex h-full items-start gap-4 rounded-[1.5rem] bg-white p-5 shadow-soft sm:p-6">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-peach text-terracotta"><Icon className="h-5 w-5 group-hover:animate-wiggle" aria-hidden /></span>
                  <p className="text-[15px] font-medium leading-relaxed">{t(key)}</p>
                </div>
              </Tilt>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const { t } = useLang();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 55%'] });
  const line = useSpring(scrollYProgress, { stiffness: 80, damping: 20 });
  return (
    <section id="cara-kerja" className={`${CONTAINER} py-3 sm:py-4`}>
      <div className={CARD}>
        <Tag>{t('landing.howTag')}</Tag>
        <SectionTitle title={t('landing.howTitle')} accent={false} />
        <div ref={ref}>
          <div className="relative mt-8 h-1.5 overflow-hidden rounded-full bg-brown/10" aria-hidden>
            <motion.div className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-terracotta via-burnt to-forest" style={{ scaleX: line }} />
          </div>
          <Stagger as="ol" className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" gap={0.14}>
            {[1, 2, 3, 4].map((n) => (
              <StaggerItem as="li" key={n} from={{ opacity: 0, y: 50, scale: 0.9 }} data-testid={`landing-step-${n}`}
                className="group flex flex-col rounded-[1.5rem] bg-white p-6 shadow-soft transition-[transform,box-shadow] duration-300 hover:shadow-lift">
                <motion.span whileHover={{ rotate: -10, scale: 1.12 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }}
                  className="grid h-12 w-12 place-items-center rounded-2xl bg-terracotta font-display text-xl font-bold text-white shadow-soft">{n}</motion.span>
                <h3 className="mt-5 text-lg font-bold">{t(`landing.s${n}`)}</h3>
                <p className="mt-1 text-sm text-muted">{t(`landing.s${n}d`)}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
        <p id="asumsi" className="mt-6 flex items-start gap-2 text-sm text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />{t('landing.note')}</p>
      </div>
    </section>
  );
}

export function Banner() {
  const { t } = useLang();
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-8%', '8%']);
  const [says, say] = useSpeech([t('emi.say2'), t('emi.say1'), t('emi.say3')]);
  return (
    <section className={`${CONTAINER} pb-14 pt-3 sm:pb-20 sm:pt-4`}>
      <Reveal kind="clipUp" duration={1.3}>
        <div ref={ref} className="relative isolate overflow-hidden rounded-[2rem]">
          <motion.img src="/assets/banner-bridge.jpg" alt="" loading="lazy" style={reduce ? undefined : { y, scale: 1.18 }} className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/85 via-ink/55 to-ink/10" aria-hidden />
          <div className="flex min-h-[14rem] flex-col items-start justify-center gap-5 p-8 pr-28 sm:min-h-[16rem] sm:p-12 sm:pr-48">
            <h2 className="max-w-md font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl"><SplitText text={t('landing.banner')} delay={0.3} /></h2>
            <Magnetic><Button size="lg" to="/register" iconRight={ArrowRight} data-testid="landing-banner-cta">{t('landing.bannerCta')}</Button></Magnetic>
          </div>
          <div className="absolute bottom-2 right-3 sm:right-10">
            <Speech text={says} className="bottom-full right-1/2 mb-1" testId="banner-emi-speech" />
            <Emi mood="happy" size={104} className="h-auto w-24 sm:w-36" interactive entrance delay={0.6} onPoke={say} testId="banner-emi" />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
