// Confetti burst in brand colours; loaded lazily and skipped when the user prefers reduced motion.
export async function celebrate(origin = { x: 0.5, y: 0.6 }) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  confetti({ particleCount: 90, spread: 70, startVelocity: 38, origin, colors: ['#C94A2F', '#D9653F', '#F8DCC5', '#3F684B', '#DDE7D5'], disableForReducedMotion: true });
}
