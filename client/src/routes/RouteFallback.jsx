import { Spinner } from '../components/common/Feedback';
import { useLang } from '../context/LangContext';

export function RouteFallback() {
  const { t } = useLang();
  return <div className="grid min-h-[50vh] place-items-center" data-testid="route-fallback"><Spinner label={t('common.loading')} /></div>;
}
