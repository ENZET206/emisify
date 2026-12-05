// Shared motion language for Emisify: durations, easings and variants used across components.
export const duration = { fast: 0.18, base: 0.32, slow: 0.6, cine: 0.9, idle: 3.2 };

export const ease = {
  out: [0.2, 0.7, 0.2, 1],
  expo: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
  spring: { type: 'spring', stiffness: 380, damping: 26 },
  bouncy: { type: 'spring', stiffness: 520, damping: 14 },
  soft: { type: 'spring', stiffness: 120, damping: 16 },
};

export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: duration.base, ease: ease.out } },
};

export const pop = {
  hidden: { opacity: 0, scale: 0.92 },
  show: { opacity: 1, scale: 1, transition: ease.spring },
};

export const stagger = (gap = 0.06, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export const page = {
  initial: { opacity: 0, y: 18, scale: 0.992 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: ease.expo } },
};

export const hoverLift = { whileHover: { y: -3 }, whileTap: { scale: 0.97 }, transition: ease.spring };
