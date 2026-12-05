import { Button } from '../../components/common/Button';
import { Logo } from '../../components/common/Logo';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';
import { Emi } from '../../components/emi/Emi';
import { SiAsap } from '../../components/emi/SiAsap';

export default function NotFoundPage() {
  const { t } = useLang();
  const { user } = useAuth();
  return (
    <div className="grid min-h-dvh place-items-center bg-soft px-6" data-testid="not-found-page">
      <div className="stagger flex max-w-md flex-col items-center text-center">
        <Logo />
        <div className="relative mt-10 flex items-end gap-2"><Emi mood="worried" size={112} interactive entrance testId="not-found-emi" /><div className="mb-10"><SiAsap level={0.7} size={96} interactive testId="not-found-asap" /></div></div>
        <p className="mt-4 animate-pop font-display text-7xl font-bold text-peach">404</p>
        <h1 className="mt-2 text-2xl font-extrabold">{t('notFound.title')}</h1>
        <p className="mt-2 text-muted">{t('notFound.body')}</p>
        <Button className="mt-6" to={user ? '/dashboard' : '/'} data-testid="not-found-home-button">{t('notFound.cta')}</Button>
      </div>
    </div>
  );
}
