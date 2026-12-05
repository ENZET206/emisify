import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls, useInView, useReducedMotion } from 'framer-motion';
import { EmiFace } from './EmiFace';
import { EmiArms } from './EmiArms';
import { useLook } from './useLook';
import { useFinePointer } from '../../motion/hooks';

export const EMI_MOODS = ['idle', 'happy', 'thinking', 'worried', 'celebrate', 'wave'];

// Body motion per mood (bounce, jump, friendly head shake…). Reduced motion → static pose.
const BODY = {
  idle: { y: [0, -2.5, 0], rotate: 0, transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } },
  happy: { y: [0, -8, 0], rotate: 0, transition: { duration: 0.9, repeat: Infinity, ease: 'easeOut', repeatDelay: 0.7 } },
  thinking: { y: 0, rotate: [0, -4, -4, 0], transition: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' } },
  worried: { y: 0, rotate: [0, -3, 3, -2, 0], transition: { duration: 1.6, repeat: Infinity, repeatDelay: 1.6 } },
  celebrate: { y: [0, -18, 0], rotate: 0, transition: { duration: 0.7, repeat: Infinity, repeatDelay: 0.35, ease: 'easeOut' } },
  wave: { y: 0, rotate: [0, 2.5, 0], transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' } },
};
const REST = { y: 0, rotate: 0 };
const BREATH = { scaleY: [1, 1.03, 1], scaleX: [1, 0.985, 1], transition: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' } };

function Sprout({ live }) {
  return (
    <motion.g style={{ originX: '60px', originY: '34px' }} animate={live ? { rotate: [-7, 6, -3, 7, -7] } : { rotate: 0 }}
      transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}>
      <path d="M60 36 C60 26 60 20 61 14" stroke="#3F684B" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M61 18 C50 8 38 12 36 18 C44 24 54 24 61 18Z" fill="#71865A" stroke="#2E211B" strokeWidth="2" strokeLinejoin="round" />
      <path d="M61 16 C70 4 84 6 86 12 C78 20 68 22 61 16Z" fill="#87905B" stroke="#2E211B" strokeWidth="2" strokeLinejoin="round" />
    </motion.g>
  );
}

// Emi, the sprout mascot. Breathes, blinks, follows the pointer with its eyes and reacts to hover / click when `interactive`.
export function Emi({ mood = 'idle', size = 120, className = '', title = 'Emi', testId = 'emi-mascot', interactive = false, entrance = false, delay = 0, onPoke }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const ref = useRef(null);
  const timer = useRef(null);
  const inView = useInView(ref, { margin: '100px' });
  const jump = useAnimationControls();
  const [temp, setTemp] = useState(null);
  const live = !reduce && inView;
  const look = useLook(ref, live && fine);
  const base = EMI_MOODS.includes(mood) ? mood : 'idle';
  const m = temp || base;

  useEffect(() => () => clearTimeout(timer.current), []);
  const react = (next, ms) => { clearTimeout(timer.current); setTemp(next); timer.current = setTimeout(() => setTemp(null), ms); };
  const poke = () => {
    react('celebrate', 1500);
    if (!reduce) jump.start({ y: [0, -24, 0], scaleY: [1, 1.1, 0.9, 1], transition: { duration: 0.6, ease: 'easeOut' } });
    onPoke?.();
  };
  const act = interactive ? {
    onClick: poke, role: 'button', tabIndex: 0,
    onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } },
    onPointerEnter: (e) => { if (e.pointerType === 'mouse' && !temp && base !== 'celebrate') react('wave', 1500); },
  } : { role: 'img' };

  return (
    <motion.svg ref={ref} viewBox="0 0 120 130" width={size} height={size * (130 / 120)} overflow="visible" aria-label={title} data-testid={testId} data-mood={m}
      className={`${interactive ? 'cursor-pointer select-none outline-none' : ''} ${className}`} style={{ transformOrigin: '50% 100%' }} {...act}
      initial={entrance && !reduce ? { opacity: 0, y: 18, scaleY: 0.35, scaleX: 1.25 } : false}
      whileInView={entrance && !reduce ? { opacity: 1, y: 0, scaleY: 1, scaleX: 1 } : undefined} viewport={{ once: true }}
      transition={{ type: 'spring', stiffness: 260, damping: 13, delay }}>
      <ellipse cx="60" cy="124" rx="30" ry="4" fill="#2E211B" opacity=".12" />
      <motion.g style={{ originX: '60px', originY: '120px' }} animate={jump}>
        <motion.g style={{ originX: '60px', originY: '120px' }} animate={live ? BODY[m] : REST}>
          <Sprout live={live} />
          <EmiArms mood={m} reduce={!live} />
          <motion.g style={{ originX: '60px', originY: '118px' }} animate={live ? BREATH : { scaleX: 1, scaleY: 1 }}>
            <path d="M60 34 C88 34 100 56 100 80 C100 104 84 118 60 118 C36 118 20 104 20 80 C20 56 32 34 60 34Z"
              fill="#DDE7D5" stroke="#2E211B" strokeWidth="2.5" />
            <path d="M34 62 C38 50 48 43 58 42" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".7" />
            <EmiFace mood={m} reduce={!live} look={look} />
          </motion.g>
        </motion.g>
      </motion.g>
    </motion.svg>
  );
}
