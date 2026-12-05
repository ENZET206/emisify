// Maps dashboard numbers to a world state. usedPct drives it; without a target, month-over-month change is used.
export function worldState({ usedPct, changePct, thisMonthKg } = {}) {
  const hasData = Number(thisMonthKg) > 0;
  if (!hasData) return { key: 'none', smog: 0, asap: 0.15, mood: 'wave' };
  let key;
  if (usedPct != null) key = usedPct < 60 ? 'clear' : usedPct <= 100 ? 'hazy' : 'smoggy';
  else key = changePct == null || changePct <= 0 ? 'clear' : changePct <= 20 ? 'hazy' : 'smoggy';
  return {
    clear: { key, smog: 0.05, asap: 0.1, mood: 'happy' },
    hazy: { key, smog: 0.4, asap: 0.55, mood: 'thinking' },
    smoggy: { key, smog: 0.78, asap: 1, mood: 'worried' },
  }[key];
}

export const SKY = {
  none: ['#FFF8F0', '#F8DCC5'],
  clear: ['#E6F0E9', '#FFF8F0'],
  hazy: ['#EFE6DA', '#F6EBDD'],
  smoggy: ['#D9D2CB', '#E8DFD6'],
};
