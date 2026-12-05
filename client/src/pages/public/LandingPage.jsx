import { useEffect } from 'react';
import { PublicNavbar, Footer } from '../../components/layout/PublicLayout';
import { useLang } from '../../context/LangContext';
import { ScrollProgress } from '../../motion/Interactive';
import { Hero, Marquee } from './landing/Hero';
import { StorySection } from './landing/StorySection';
import { Features, Split, Benefits, Problem, HowItWorks, Banner } from './landing/Sections';

export default function LandingPage() {
  const { t } = useLang();
  // Smooth anchor scrolling only while the landing page is mounted.
  useEffect(() => {
    document.documentElement.classList.add('scroll-smooth-page');
    return () => document.documentElement.classList.remove('scroll-smooth-page');
  }, []);
  return (
    <div className="min-h-dvh overflow-x-clip bg-soft" data-testid="landing-page">
      <ScrollProgress />
      <PublicNavbar />
      <main>
        <Hero />
        <Marquee />
        <Features />
        <StorySection />
        <div className="pt-10 sm:pt-16">
          <Split id="tentang" tag={t('landing.aboutTag')} title={t('landing.aboutTitle')} body={t('landing.aboutBody')} img="/assets/about-park.jpg" alt="Taman kota dengan gedung tinggi" />
          <Split tag={t('landing.goalTag')} title={t('landing.goalTitle')} body={t('landing.goalBody')} img="/assets/goal-transit.jpg" alt="Kereta melintas di kota" reverse />
          <Benefits />
          <Problem />
          <HowItWorks />
          <Banner />
        </div>
      </main>
      <Footer />
    </div>
  );
}
