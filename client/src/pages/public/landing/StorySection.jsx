import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { MousePointerClick } from 'lucide-react';
import { WorldStage } from '../../../components/emi/WorldStage';
import { useLang } from '../../../context/LangContext';
import { celebrate } from '../../../motion/celebrate';
import { ease } from '../../../motion';

const CONTAINER = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const ACTS = [{ mood: 'worried', asap: 1 }, { mood: 'thinking', asap: 0.55 }, { mood: 'celebrate', asap: 0.1 }];
const stepOf = (v) => (v < 0.36 ? 0 : v < 0.7 ? 1 : 2);

function Chapter({ step }) {
  const { t } = useLang();
  const n = step + 1;
  return (
    <motion.div key={step} data-testid={`story-step-${n}`} className="relative"
      initial={{ opacity: 0, y: 34, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -26, filter: 'blur(8px)' }} transition={{ duration: 0.5, ease: ease.expo }}>
      <span className="pointer-events-none absolute -top-10 right-0 font-display text-7xl font-bold leading-none text-terracotta/15 sm:-top-16 sm:text-9xl" aria-hidden>0{n}</span>
      <p className="label-sm relative text-terracotta">{t(`story.s${n}k`)}</p>
      <h3 className="relative mt-1 font-display text-2xl font-bold leading-tight tracking-tight sm:text-4xl">{t(`story.s${n}t`)}</h3>
      <p className="relative mt-2 max-w-md text-sm leading-relaxed text-ink/80 sm:mt-3 sm:text-lg">{t(`story.s${n}d`)}</p>
    </motion.div>
  );
}

// Static version for people who prefer reduced motion: all chapters visible, world already clear.
function StaticStory() {
  const { t } = useLang();
  const clean = useMotionValue(1);
  return (
    <section id="cerita" className={`${CONTAINER} py-14`} data-testid="landing-story">
      <h2 className="font-display text-3xl font-bold sm:text-4xl">{t('story.title')}</h2>
      <div className="mt-6 grid items-center gap-8 lg:grid-cols-2">
        <ol className="space-y-5">{[1, 2, 3].map((n) => <li key={n}><h3 className="text-lg font-bold">{t(`story.s${n}t`)}</h3><p className="text-ink/80">{t(`story.s${n}d`)}</p></li>)}</ol>
        <WorldStage clean={clean} mood="happy" asapLevel={0.1} message={t('story.w3')} worldKey="clear" testId="story-world" />
      </div>
    </section>
  );
}

// Pinned scene: scrolling clears the smog, shrinks Si Asap and walks through three chapters.
function ScrollStory() {
  const { t } = useLang();
  const ref = useRef(null);
  const fired = useRef(false);
  const [step, setStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.4 });
  const clean = useTransform(p, [0.1, 0.86], [0, 1], { clamp: true });
  const asapScale = useTransform(p, [0, 0.86], [1.3, 0.55], { clamp: true });
  const tint = useTransform(p, [0.2, 0.9], [0, 1]);
  const worldTilt = useTransform(p, [0, 1], [-2.5, 1.5]);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setStep((s) => (stepOf(v) === s ? s : stepOf(v))));
  useEffect(() => {
    if (step !== 2 || fired.current) return undefined;
    // Only celebrate if the reader is still inside the pinned scene (not when jumping past it).
    const id = setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (!r || r.bottom < window.innerHeight * 0.95 || r.top > 0) return;
      fired.current = true;
      celebrate({ x: 0.65, y: 0.55 });
    }, 450);
    return () => clearTimeout(id);
  }, [step]);
  const jump = (i) => {
    const el = ref.current;
    if (!el) return;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.offsetTop + span * [0.05, 0.52, 0.95][i], behavior: 'smooth' });
  };

  return (
    <section ref={ref} id="cerita" className="relative h-[300vh]" data-testid="landing-story" data-step={step + 1}>
      <div className="sticky top-0 flex h-dvh items-center overflow-hidden bg-[#EAE2D9]">
        <motion.div className="absolute inset-0 bg-gradient-to-br from-mint via-soft to-peach/60" style={{ opacity: tint }} aria-hidden />
        <div className="absolute -left-24 top-1/4 h-72 w-72 animate-blob bg-terracotta/10 blur-2xl" aria-hidden />
        <div className={`${CONTAINER} relative grid items-center gap-6 pt-16 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12 lg:pt-10`}>
          <div>
            <p className="inline-flex rounded-full bg-ink px-3 py-1 text-xs font-bold text-cream">{t('story.tag')}</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-5xl">{t('story.title')}</h2>
            <div className="mt-8 min-h-[10.5rem] sm:mt-14 sm:min-h-[15rem]">
              <AnimatePresence mode="wait"><Chapter key={step} step={step} /></AnimatePresence>
            </div>
            <div className="mt-2 flex items-center gap-3 sm:mt-6">
              {ACTS.map((_, i) => (
                <button key={i} type="button" onClick={() => jump(i)} aria-label={t(`story.s${i + 1}k`)} aria-current={step === i} data-testid={`story-dot-${i + 1}`}
                  className={`h-2.5 rounded-full transition-[width,background-color] duration-500 ${step === i ? 'w-10 bg-terracotta' : 'w-2.5 bg-brown/25 hover:bg-brown/50'}`} />
              ))}
              <div className="relative ml-2 h-1 flex-1 overflow-hidden rounded-full bg-brown/15"><motion.div className="absolute inset-0 origin-left rounded-full bg-forest" style={{ scaleX: p }} /></div>
            </div>
            <p className="mt-4 hidden items-center gap-2 text-sm font-medium text-muted sm:flex"><MousePointerClick className="h-4 w-4" aria-hidden />{t('story.poke')}</p>
          </div>
          <motion.div style={{ rotate: worldTilt }} className="will-change-transform">
            <WorldStage clean={clean} mood={ACTS[step].mood} asapLevel={ACTS[step].asap} asapScale={asapScale} message={t(`story.w${step + 1}`)}
              worldKey={['smoggy', 'hazy', 'clear'][step]} testId="story-world" className="mx-auto max-h-[46dvh] lg:max-h-none" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export function StorySection() {
  const reduce = useReducedMotion();
  return reduce ? <StaticStory /> : <ScrollStory />;
}
