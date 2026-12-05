import { AnimatePresence, motion } from 'framer-motion';

// Small sticker-style speech bubble that pops next to a character.
export function Speech({ text, className = '', testId = 'speech-bubble' }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.span key={text} role="status" data-testid={testId}
          initial={{ opacity: 0, y: 10, scale: 0.7, rotate: -4 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} exit={{ opacity: 0, y: -6, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          className={`pointer-events-none absolute z-20 w-max max-w-[13rem] rounded-sticker border-2 border-ink bg-white px-3 py-1.5 text-xs font-bold leading-snug text-ink shadow-sticker ${className}`}>
          {text}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
