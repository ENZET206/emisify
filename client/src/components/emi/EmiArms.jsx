import { motion } from 'framer-motion';

const arm = { stroke: '#2E211B', strokeWidth: 2.5, fill: '#DDE7D5', strokeLinejoin: 'round' };

// Arm poses per mood; the waving / celebrating arms animate unless reduced motion is on.
export function EmiArms({ mood, reduce }) {
  if (mood === 'celebrate') {
    return (
      <g>
        <path d="M26 70 C14 58 10 44 14 38 C20 40 26 54 32 64Z" {...arm} />
        <path d="M94 70 C106 58 110 44 106 38 C100 40 94 54 88 64Z" {...arm} />
        {!reduce && [[14, 30], [106, 30], [60, 6]].map(([x, y], i) => (
          <motion.path key={i} d={`M${x} ${y - 5} L${x + 1.5} ${y - 1.5} L${x + 5} ${y} L${x + 1.5} ${y + 1.5} L${x} ${y + 5} L${x - 1.5} ${y + 1.5} L${x - 5} ${y} L${x - 1.5} ${y - 1.5}Z`}
            fill="#D9653F" animate={{ scale: [0.4, 1.1, 0.4], opacity: [0, 1, 0] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.25 }} />
        ))}
      </g>
    );
  }
  if (mood === 'wave') {
    return (
      <g>
        <path d="M24 86 C14 92 12 100 16 104 C22 102 26 96 28 92Z" {...arm} />
        <motion.path d="M94 74 C104 62 110 50 106 44 C100 46 94 58 88 68Z" {...arm}
          style={{ originX: '92px', originY: '72px' }} animate={reduce ? undefined : { rotate: [0, -22, 6, -22, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.8 }} />
      </g>
    );
  }
  if (mood === 'thinking') {
    return (
      <g>
        <path d="M24 86 C14 92 12 100 16 104 C22 102 26 96 28 92Z" {...arm} />
        <path d="M94 88 C88 100 76 106 70 104 C70 98 82 94 90 86Z" {...arm} />
      </g>
    );
  }
  return (
    <g>
      <path d="M24 86 C14 92 12 100 16 104 C22 102 26 96 28 92Z" {...arm} />
      <path d="M96 86 C106 92 108 100 104 104 C98 102 94 96 92 92Z" {...arm} />
    </g>
  );
}
