import { useRef } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion, useTransform } from 'framer-motion';
import { Emi } from './Emi';
import { SiAsap } from './SiAsap';
import { Speech } from './Speech';
import { useSpeech } from './useLook';
import { Sky, FarLayer, MidLayer, NearLayer, Atmosphere } from './WorldScenery';
import { useLang } from '../../context/LangContext';
import { useDepth, useFinePointer, usePointerField } from '../../motion/hooks';
import { ease } from '../../motion';

// The living diorama. `clean` is a MotionValue 0 (thick smog) → 1 (clear sky) that every layer listens to.
export function WorldStage({ clean, mood, asapLevel, asapScale, showAsap = true, warm = false, message, worldKey, aspect = 'aspect-[20/11]', className = '', testId = 'emi-world' }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const ref = useRef(null);
  const inView = useInView(ref, { margin: '160px' });
  const { mx, my, handlers } = usePointerField(!reduce && fine);
  const smog = useTransform(clean, (v) => 1 - v);
  const far = useDepth(mx, my, -8);
  const mid = useDepth(mx, my, -16);
  const near = useDepth(mx, my, 22);
  const front = useDepth(mx, my, 34);
  const [emiSays, emiSay] = useSpeech([t('emi.say1'), t('emi.say2'), t('emi.say3')]);
  const [asapSays, asapSay] = useSpeech([t('asap.say1'), t('asap.say2')]);

  return (
    <div ref={ref} {...handlers} data-testid={testId} data-world={worldKey}
      className={`relative isolate ${aspect} overflow-hidden rounded-leaf border border-line/70 shadow-lift ${inView ? '' : 'anim-paused'} ${className}`}>
      <Sky smog={smog} warm={warm} />
      <FarLayer style={far} smog={smog} />
      <MidLayer style={mid} smog={smog} clean={clean} />
      <NearLayer style={near} clean={clean} />
      <Atmosphere clean={clean} smog={smog} light={!fine} />
      <motion.div style={front} className="absolute bottom-[6%] left-[7%] w-[24%] max-w-[170px]">
        <Speech text={emiSays} className="bottom-full left-1/2 mb-1" testId={`${testId}-emi-speech`} />
        <Emi mood={mood} size={170} className="h-auto w-full" interactive entrance delay={0.25} onPoke={emiSay} testId={`${testId}-emi`} />
      </motion.div>
      {showAsap && (
        <motion.div style={{ ...near, scale: asapScale }} className="absolute right-[6%] top-[7%] w-[28%] max-w-[190px]">
          <Speech text={asapSays} className="right-1/2 top-full mt-1" testId={`${testId}-asap-speech`} />
          <motion.div initial={reduce ? false : { x: 120, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, delay: 0.5, ease: ease.expo }}>
            <SiAsap level={asapLevel} size={190} className="h-auto w-full" interactive onPoke={asapSay} testId={`${testId}-asap`} />
          </motion.div>
        </motion.div>
      )}
      <div className="grain pointer-events-none absolute inset-0" aria-hidden />
      <AnimatePresence mode="wait">
        {message && (
          <motion.p key={message} data-testid={`${testId}-message`}
            initial={reduce ? false : { opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45, ease: ease.expo }}
            className="absolute bottom-3 right-3 max-w-[58%] rounded-2xl bg-white/85 px-3 py-2 text-right text-xs font-semibold text-ink shadow-soft backdrop-blur-sm sm:bottom-4 sm:right-4 sm:text-sm">{message}</motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
