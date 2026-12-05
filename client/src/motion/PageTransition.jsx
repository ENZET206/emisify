import { motion, useReducedMotion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { page } from './index';

// Soft enter animation on every route change (no exit, so the next page never waits).
export function PageTransition({ children }) {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  if (reduce) return children;
  return (
    <motion.div key={pathname} initial={page.initial} animate={page.animate} style={{ transformOrigin: '50% 0%' }} data-testid="page-transition">
      {children}
    </motion.div>
  );
}
