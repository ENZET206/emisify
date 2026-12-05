import { useEffect } from 'react';
import { useSpring } from 'framer-motion';
import { WorldStage } from './WorldStage';
import { worldState } from './worldState';
import { useLang } from '../../context/LangContext';

// "Dunia Emi" for the dashboard: the air settles into the state derived from usedPct / changePct / thisMonthKg.
export function EmiWorld({ usedPct = null, changePct = null, thisMonthKg = 0, aspect, className = '', testId = 'emi-world' }) {
  const { t } = useLang();
  const s = worldState({ usedPct, changePct, thisMonthKg });
  const target = 1 - s.smog;
  const clean = useSpring(Math.max(0, target - 0.45), { stiffness: 26, damping: 14 });
  useEffect(() => { clean.set(target); }, [clean, target]);
  return (
    <WorldStage clean={clean} mood={s.mood} asapLevel={s.asap} showAsap={s.key !== 'none'} warm={s.key === 'none'}
      message={t(`world.${s.key}`)} worldKey={s.key} aspect={aspect} className={className} testId={testId} />
  );
}
