import { motion, useReducedMotion } from 'framer-motion';
import { ease } from './index';

const KINDS = {
  rise: { hidden: { opacity: 0, y: 32 }, show: { opacity: 1, y: 0 } },
  left: { hidden: { opacity: 0, x: -56 }, show: { opacity: 1, x: 0 } },
  right: { hidden: { opacity: 0, x: 56 }, show: { opacity: 1, x: 0 } },
  scale: { hidden: { opacity: 0, scale: 0.84 }, show: { opacity: 1, scale: 1 } },
  clipUp: { hidden: { clipPath: 'inset(100% 0% 0% 0% round 24px)' }, show: { clipPath: 'inset(0% 0% 0% 0% round 24px)' } },
  clipLeft: { hidden: { clipPath: 'inset(0% 100% 0% 0% round 24px)' }, show: { clipPath: 'inset(0% 0% 0% 0% round 24px)' } },
  clipRight: { hidden: { clipPath: 'inset(0% 0% 0% 100% round 24px)' }, show: { clipPath: 'inset(0% 0% 0% 0% round 24px)' } },
};

// Scroll-triggered reveal. `kind` picks the character of the movement; plain element under reduced motion.
export function Reveal({ as = 'div', kind = 'rise', delay = 0, duration = 0.9, amount = 0.25, className, children, ...rest }) {
  const reduce = useReducedMotion();
  if (reduce) { const Plain = as; return <Plain className={className} {...rest}>{children}</Plain>; }
  const Tag = motion[as];
  const transition = { duration, delay, ease: ease.expo };
  // A fully clipped element never counts as "in view", so clip reveals are observed on an unclipped wrapper.
  if (kind.startsWith('clip')) {
    return (
      <Tag className={className} initial="hidden" whileInView="show" viewport={{ once: true, amount }} {...rest}>
        <motion.div variants={KINDS[kind]} transition={transition}>{children}</motion.div>
      </Tag>
    );
  }
  return (
    <Tag className={className} variants={KINDS[kind]} initial="hidden" whileInView="show" viewport={{ once: true, amount }} transition={transition} {...rest}>{children}</Tag>
  );
}

// Word-by-word mask reveal for headlines.
export function SplitText({ text, className = '', delay = 0, gap = 0.07, inView = true }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className={className}>{text}</span>;
  const trigger = inView ? { whileInView: 'show', viewport: { once: true, amount: 0.6 } } : { animate: 'show' };
  const words = String(text).split(' ');
  return (
    <motion.span className={className} initial="hidden" {...trigger} variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }}>
      {words.map((w, i) => (
        <span key={`${w}-${i}`}>
          <span className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
            <motion.span className="inline-block origin-bottom-left will-change-transform"
              variants={{ hidden: { y: '115%', rotate: 7 }, show: { y: 0, rotate: 0, transition: { duration: 1, ease: ease.expo } } }}>{w}</motion.span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </motion.span>
  );
}

export function Stagger({ as = 'div', gap = 0.09, delay = 0, amount = 0.2, className, children, ...rest }) {
  const reduce = useReducedMotion();
  if (reduce) { const Plain = as; return <Plain className={className} {...rest}>{children}</Plain>; }
  const Tag = motion[as];
  return (
    <Tag className={className} initial="hidden" whileInView="show" viewport={{ once: true, amount }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }} {...rest}>{children}</Tag>
  );
}

// Child of <Stagger>. `from` lets every item own a different starting pose.
export function StaggerItem({ as = 'div', from = { opacity: 0, y: 28 }, spring = false, className, children, ...rest }) {
  const reduce = useReducedMotion();
  if (reduce) { const Plain = as; return <Plain className={className} {...rest}>{children}</Plain>; }
  const Tag = motion[as];
  const transition = spring ? { type: 'spring', stiffness: 260, damping: 18 } : { duration: 0.85, ease: ease.expo };
  return (
    <Tag className={className} variants={{ hidden: from, show: { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, transition } }} {...rest}>{children}</Tag>
  );
}
