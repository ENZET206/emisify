import { useEffect, useState } from 'react';
import { useSpring } from 'framer-motion';

const clamp = (v) => Math.max(-1, Math.min(1, v));

// Eyes follow the pointer: returns spring values in -1..1 relative to the element centre.
export function useLook(ref, enabled, range = 340) {
  const x = useSpring(0, { stiffness: 150, damping: 18, mass: 0.4 });
  const y = useSpring(0, { stiffness: 150, damping: 18, mass: 0.4 });
  useEffect(() => {
    if (!enabled) { x.set(0); y.set(0); return undefined; }
    const onMove = (e) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      x.set(clamp((e.clientX - (r.left + r.width / 2)) / range));
      y.set(clamp((e.clientY - (r.top + r.height / 2)) / range));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [enabled, range, ref, x, y]);
  return { x, y };
}

// Cycles through short lines when a character is poked; the line disappears by itself.
export function useSpeech(lines, ms = 2400) {
  const [state, setState] = useState({ i: -1, text: null });
  useEffect(() => {
    if (!state.text) return undefined;
    const id = setTimeout(() => setState((s) => ({ ...s, text: null })), ms);
    return () => clearTimeout(id);
  }, [state, ms]);
  const say = () => setState((s) => { const i = (s.i + 1) % lines.length; return { i, text: lines[i] }; });
  return [state.text, say];
}
