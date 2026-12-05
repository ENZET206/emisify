import { useMemo } from 'react';
import { motion, useTransform } from 'framer-motion';

const INK = '#2E211B';
const line = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round', fill: 'none' };

function Eyes({ mood, reduce, look }) {
  // Each Emi blinks on its own rhythm so several on one page never blink in sync.
  const gap = useMemo(() => 2.2 + Math.random() * 3.2, []);
  const x = useTransform(look.x, (v) => v * 3.4);
  const y = useTransform(look.y, (v) => v * 2.6);
  if (mood === 'happy' || mood === 'celebrate') {
    return <motion.g {...line} style={{ x }}><path d="M42 80 Q47 73 52 80" /><path d="M68 80 Q73 73 78 80" /></motion.g>;
  }
  const off = mood === 'thinking' ? { x: 2, y: -3 } : { x: 0, y: 0 };
  return (
    <motion.g style={{ x, y }}>
      <motion.g style={{ originY: '78px' }} animate={reduce ? { scaleY: 1 } : { scaleY: [1, 0.08, 1] }}
        transition={{ duration: 0.22, repeat: Infinity, repeatDelay: gap, ease: 'easeInOut' }}>
        <ellipse cx={47 + off.x} cy={78 + off.y} rx="4.2" ry="5.2" fill={INK} />
        <ellipse cx={73 + off.x} cy={78 + off.y} rx="4.2" ry="5.2" fill={INK} />
        <circle cx={48.5 + off.x} cy={76 + off.y} r="1.4" fill="#fff" />
        <circle cx={74.5 + off.x} cy={76 + off.y} r="1.4" fill="#fff" />
      </motion.g>
    </motion.g>
  );
}

const MOUTH = {
  idle: <path d="M53 92 Q60 97 67 92" {...line} />,
  happy: <path d="M50 90 Q60 102 70 90 Z" fill="#C94A2F" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />,
  celebrate: <path d="M49 89 Q60 106 71 89 Z" fill="#C94A2F" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />,
  thinking: <circle cx="62" cy="94" r="3" fill="none" stroke={INK} strokeWidth="2.5" />,
  worried: <path d="M52 96 Q56 92 60 95 Q64 98 68 94" {...line} />,
  wave: <path d="M52 91 Q60 99 68 91" {...line} />,
};

export function EmiFace({ mood, reduce, look }) {
  return (
    <g>
      {mood === 'worried' && <g {...line} strokeWidth="2.5"><path d="M41 68 L51 65" /><path d="M69 65 L79 68" /></g>}
      {mood === 'thinking' && <path d="M67 66 L79 64" {...line} strokeWidth="2.5" />}
      <Eyes mood={mood} reduce={reduce} look={look} />
      <ellipse cx="38" cy="89" rx="6" ry="3.6" fill="#F8DCC5" />
      <ellipse cx="82" cy="89" rx="6" ry="3.6" fill="#F8DCC5" />
      {/* The mouth pops softly whenever the expression changes. */}
      <motion.g key={mood} style={{ originX: '60px', originY: '93px' }} initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 18 }}>{MOUTH[mood]}</motion.g>
    </g>
  );
}
