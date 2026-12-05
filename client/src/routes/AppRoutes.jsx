import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute, GuestRoute } from './guards';
import { AppLayout } from '../components/layout/AppLayout';
import { RouteFallback } from './RouteFallback';

// Every page is its own chunk; the landing page stays small and charts load only where needed.
const LandingPage = lazy(() => import('../pages/public/LandingPage'));
const NotFoundPage = lazy(() => import('../pages/public/NotFoundPage'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const GoogleCallbackPage = lazy(() => import('../pages/auth/GoogleCallbackPage'));
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage'));
const SelectActivityPage = lazy(() => import('../pages/activities/SelectActivityPage'));
const SelectCategoryPage = lazy(() => import('../pages/activities/SelectCategoryPage'));
const InputActivityPage = lazy(() => import('../pages/activities/InputActivityPage'));
const ResultPage = lazy(() => import('../pages/emissions/ResultPage'));
const HistoryPage = lazy(() => import('../pages/emissions/HistoryPage'));
const ImpactPage = lazy(() => import('../pages/emissions/ImpactPage'));
const ImpactDetailPage = lazy(() => import('../pages/emissions/ImpactDetailPage'));
const ItemDetailPage = lazy(() => import('../pages/emissions/ItemDetailPage'));
const RecommendationsPage = lazy(() => import('../pages/recommendations/RecommendationsPage'));
const RecommendationDetailPage = lazy(() => import('../pages/recommendations/RecommendationDetailPage'));
const AskAiPage = lazy(() => import('../pages/recommendations/AskAiPage'));
const ChallengesPage = lazy(() => import('../pages/challenges/ChallengesPage'));
const ProgressPage = lazy(() => import('../pages/progress/ProgressPage'));
const ProfilePage = lazy(() => import('../pages/profile/ProfilePage'));
// Development-only preview of the Phase 1 design foundation (Emi, Si Asap, Dunia Emi). Not built for production.
const DesignLabPage = import.meta.env.DEV ? lazy(() => import('../pages/dev/DesignLabPage')) : null;

export default function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/auth/google" element={<GoogleCallbackPage />} />
        {DesignLabPage && <Route path="/_design" element={<DesignLabPage />} />}
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/calculator" element={<SelectActivityPage />} />
          <Route path="/calculator/result" element={<ResultPage />} />
          <Route path="/calculator/:activity" element={<SelectCategoryPage />} />
          <Route path="/calculator/:activity/:subType" element={<InputActivityPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/impact" element={<ImpactPage />} />
          <Route path="/impact/:slug" element={<ImpactDetailPage />} />
          <Route path="/items/:id" element={<ItemDetailPage />} />
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/recommendations/:id" element={<RecommendationDetailPage />} />
          <Route path="/ask-ai" element={<AskAiPage />} />
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
