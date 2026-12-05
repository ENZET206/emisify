import { useEffect, useRef } from 'react';
import { animate, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { ease } from './index';
import { useFinePointer } from './hooks';

// Element gently follows the pointer while hovered (desktop only).
export function Magnetic({ children, strength = 0.3, className = '' }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const x = useSpring(0, { stiffness: 220, damping: 15, mass: 0.4 });
  const y = useSpring(0, { stiffness: 220, damping: 15, mass: 0.4 });
  if (reduce || !fine) return <span className={`inline-block ${className}`}>{children}</span>;
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  return (
    <motion.span className={`inline-block ${className}`} style={{ x, y }} onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0); }}>{children}</motion.span>
  );
}

// 3D tilt that follows the pointer, with a soft light that tracks it.
export function Tilt({ children, className = '', max = 8, glare = true, ...rest }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const rx = useSpring(0, { stiffness: 180, damping: 16 });
  const ry = useSpring(0, { stiffness: 180, damping: 16 });
  const gx = useMotionValue(50);
  const gy = useMotionValue(50);
  const light = useMotionTemplate`radial-gradient(220px circle at ${gx}% ${gy}%, rgba(255,255,255,.6), transparent 65%)`;
  if (reduce || !fine) return <div className={className} {...rest}>{children}</div>;
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * max * 2);
    rx.set((0.5 - py) * max * 2);
    gx.set(px * 100);
    gy.set(py * 100);
  };
  return (
    <motion.div className={`group/tilt relative ${className}`} style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={move} onPointerLeave={() => { rx.set(0); ry.set(0); }} whileHover={{ scale: 1.025 }} transition={ease.soft} {...rest}>
      {children}
      {glare && <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/tilt:opacity-100" style={{ background: light }} />}
    </motion.div>
  );
}

// Number that counts up once when it scrolls into view.
export function CountUp({ value, format = (v) => String(Math.round(v)), duration = 1.4, ...rest }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || reduce || !Number.isFinite(Number(value))) return undefined;
    const c = animate(0, Number(value), { duration, ease: ease.expo, onUpdate: (v) => { if (ref.current) ref.current.textContent = format(v); } });
    return () => c.stop();
  }, [inView, value, reduce]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} {...rest}>{format(value)}</span>;
}

// Thin reading-progress line at the top of long pages.
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const s = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-terracotta via-burnt to-forest" style={{ scaleX: s }} data-testid="scroll-progress" />;
}

// Progress bar that fills with a transform (no layout work) when it enters the viewport.
export function ProgressBar({ pct, track = 'h-2 bg-white', bar = 'bg-forest', ...rest }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true });
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <div ref={ref} className={`overflow-hidden rounded-full ${track}`} {...rest}>
      <motion.div className={`h-full w-full rounded-full ${bar}`} initial={false} animate={{ x: inView || reduce ? `${p - 100}%` : '-100%' }}
        transition={{ duration: 1.2, ease: ease.expo, delay: 0.1 }} />
    </div>
  );
}
