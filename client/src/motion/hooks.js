import { useEffect, useState } from 'react';
import { useSpring, useTransform } from 'framer-motion';

const FINE = '(hover: hover) and (pointer: fine)';

// True only on devices with a real hovering pointer; pointer-driven effects stay off on touch.
export function useFinePointer() {
  const [fine, setFine] = useState(() => window.matchMedia?.(FINE).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia(FINE);
    const on = () => setFine(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return fine;
}

// Pointer position inside a container, normalised to -0.5..0.5 and smoothed with a spring.
export function usePointerField(enabled = true) {
  const mx = useSpring(0, { stiffness: 60, damping: 18, mass: 0.6 });
  const my = useSpring(0, { stiffness: 60, damping: 18, mass: 0.6 });
  const onPointerMove = (e) => {
    if (!enabled || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onPointerLeave = () => { mx.set(0); my.set(0); };
  return { mx, my, handlers: { onPointerMove, onPointerLeave } };
}

// Parallax offsets for one depth layer of a pointer field (positive = closer to the viewer).
export const useDepth = (mx, my, d) => ({ x: useTransform(mx, (v) => v * d), y: useTransform(my, (v) => v * d * 0.45) });
