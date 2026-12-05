import { useMemo, useRef, useState } from 'react';
import { motion, useAnimationControls, useInView, useReducedMotion, useTransform } from 'framer-motion';
import { useLook } from './useLook';
import { useFinePointer } from '../../motion/hooks';

const INK = '#2E211B';
const mix = (a, b, t) => Math.round(a + (b - a) * t);
const shade = (t) => `rgb(${mix(236, 120, t)},${mix(230, 112, t)},${mix(226, 108, t)})`;

// Three outlines with the same structure, so the cloud can morph between them like real smoke.
const SHAPES = [
  'M30 78 C14 78 10 60 24 54 C20 38 40 30 50 40 C54 24 80 22 84 40 C100 34 112 52 100 62 C110 74 98 84 88 78 Z',
  'M30 79 C11 81 7 58 22 52 C16 35 41 26 51 38 C57 20 83 24 86 41 C103 31 115 54 102 63 C113 77 97 87 88 79 Z',
  'M31 77 C17 75 13 63 26 56 C23 41 39 34 49 42 C52 28 77 20 82 39 C97 37 109 50 98 60 C107 71 99 81 88 77 Z',
];
const WISPS = [[38, 34, 5], [62, 26, 6.5], [84, 36, 4.5], [50, 30, 4], [74, 30, 5]];
const BURST = [[-34, -22], [34, -24], [-44, 8], [44, 6], [-18, -40], [18, -42], [0, 30]];

// "Si Asap" — the friendly smog cloud. `level` 0..1: small & smiling → big & grumpy. Drifts, morphs and puffs; click to "poof".
export function SiAsap({ level = 0.5, size = 120, className = '', testId = 'si-asap', interactive = false, onPoke }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const ref = useRef(null);
  const inView = useInView(ref, { margin: '100px' });
  const poof = useAnimationControls();
  const [burst, setBurst] = useState(0);
  const live = !reduce && inView;
  const look = useLook(ref, live && fine);
  const ex = useTransform(look.x, (v) => v * 3);
  const ey = useTransform(look.y, (v) => v * 2.2);
  const blinkGap = useMemo(() => 2.6 + Math.random() * 3, []);
  const l = Math.max(0, Math.min(1, level));
  const scale = 0.7 + l * 0.6;
  const mouth = l < 0.35 ? 'M52 70 Q60 77 68 70' : l < 0.7 ? 'M52 72 L68 72' : 'M52 75 Q60 67 68 75';
  const wisps = WISPS.slice(0, 2 + Math.round(l * 3));

  const poke = () => {
    if (!reduce) {
      setBurst((b) => b + 1);
      poof.start({ scale: [1, 1.2, 0.1, 0.1, 1.12, 1], opacity: [1, 1, 0, 0, 1, 1], rotate: [0, -8, 24, 0, -4, 0], transition: { duration: 1.5, times: [0, 0.12, 0.34, 0.56, 0.84, 1], ease: 'easeInOut' } });
    }
    onPoke?.();
  };
  const act = interactive ? {
    onClick: poke, role: 'button', tabIndex: 0,
    onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } },
  } : { role: 'img' };

  return (
    <svg ref={ref} viewBox="0 0 120 100" width={size} height={size * (100 / 120)} overflow="visible" aria-label="Si Asap" data-testid={testId} data-level={l.toFixed(2)}
      className={`${interactive ? 'cursor-pointer select-none outline-none' : ''} ${className}`} {...act}>
      {/* Lissajous-like drift: x, y and tilt run on different periods so the loop never looks repeated. */}
      <motion.g animate={live ? { x: [0, 5, 0, -5, 0], y: [0, -3, 2, -2, 0], rotate: [0, 1.5, 0, -1.5, 0] } : { x: 0, y: 0, rotate: 0 }}
        transition={{ x: { duration: 7.3, repeat: Infinity, ease: 'easeInOut' }, y: { duration: 4.9, repeat: Infinity, ease: 'easeInOut' }, rotate: { duration: 9.1, repeat: Infinity, ease: 'easeInOut' } }}
        style={{ originX: '60px', originY: '60px' }}>
        <motion.g style={{ originX: '60px', originY: '60px' }} initial={false} animate={{ scale }} transition={{ type: 'spring', stiffness: 110, damping: 13 }}>
          <motion.g style={{ originX: '60px', originY: '60px' }} animate={poof} whileHover={interactive && live ? { scale: 0.93 } : undefined}>
            {live && wisps.map(([x, y, r], i) => (
              <motion.circle key={i} cx={x} cy={y} r={r} fill={shade(l)} stroke={INK} strokeWidth="1.4"
                animate={{ y: [6, -24 - i * 3], x: [0, i % 2 ? 7 : -6], opacity: [0, 0.75, 0], scale: [0.5, 1.25] }}
                transition={{ duration: 3.4 + i * 0.6, repeat: Infinity, delay: i * 0.9, ease: 'easeOut' }} />
            ))}
            <motion.path d={SHAPES[0]} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" initial={false}
              animate={live ? { d: [SHAPES[0], SHAPES[1], SHAPES[2], SHAPES[0]], fill: shade(l) } : { d: SHAPES[0], fill: shade(l) }}
              transition={{ d: { duration: 8, repeat: Infinity, ease: 'easeInOut' }, fill: { duration: 0.8 } }} />
            <path d="M34 56 C36 48 42 44 48 46" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".6" />
            {l >= 0.7 && <g stroke={INK} strokeWidth="2.5" strokeLinecap="round"><path d="M44 52 L52 56" /><path d="M76 52 L68 56" /></g>}
            <motion.g style={{ x: ex, y: ey }}>
              <motion.g style={{ originY: '61px' }} animate={live ? { scaleY: [1, 0.1, 1] } : { scaleY: 1 }} transition={{ duration: 0.22, repeat: Infinity, repeatDelay: blinkGap }}>
                <circle cx="48" cy="61" r="3.6" fill={INK} />
                <circle cx="72" cy="61" r="3.6" fill={INK} />
              </motion.g>
            </motion.g>
            {l < 0.35 && <g fill="#F8DCC5"><ellipse cx="40" cy="69" rx="4.5" ry="2.6" /><ellipse cx="80" cy="69" rx="4.5" ry="2.6" /></g>}
            <path d={mouth} stroke={INK} strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </motion.g>
        </motion.g>
      </motion.g>
      {burst > 0 && BURST.map(([dx, dy], i) => (
        <motion.circle key={`${burst}-${i}`} cx="60" cy="58" r={5 + (i % 3) * 2} fill={shade(l)} stroke={INK} strokeWidth="1.4"
          initial={{ x: 0, y: 0, opacity: 0.9, scale: 0.6 }} animate={{ x: dx, y: dy, opacity: 0, scale: 1.6 }} transition={{ duration: 0.9, delay: 0.18, ease: 'easeOut' }} />
      ))}
    </svg>
  );
}
