import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { AuthLayout } from '../components/layout/AuthLayout';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '../pages/auth/VerifyEmailPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { WebsitesListPage } from '../pages/websites/WebsitesListPage';
import { OnboardingPage } from '../pages/websites/OnboardingPage';
import { WebsiteDetailsPage } from '../pages/websites/WebsiteDetailsPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { AdminPortalPage } from '../pages/admin/AdminPortalPage';
import { AnalyticsPage } from '../pages/analytics/AnalyticsPage';
import { AIOverviewPage } from '../pages/ai-intelligence/AIOverviewPage';
import { BusinessUnderstandingPage } from '../pages/ai-intelligence/BusinessUnderstandingPage';
import { BehaviourAnalysisPage } from '../pages/ai-intelligence/BehaviourAnalysisPage';
import { RecommendationsPage } from '../pages/ai-intelligence/RecommendationsPage';
import { PersonalizationPage } from '../pages/ai-intelligence/PersonalizationPage';
import { BusinessInsightsPage } from '../pages/ai-intelligence/BusinessInsightsPage';
import { NotificationOverviewPage } from '../pages/notifications/NotificationOverviewPage';
import { CommunicationSettingsPage } from '../pages/notifications/CommunicationSettingsPage';
import { TemplatesPage } from '../pages/notifications/TemplatesPage';
import { TeamManagementPage } from '../pages/notifications/TeamManagementPage';
import { LeadAssignmentPage } from '../pages/notifications/LeadAssignmentPage';
import { AutomationBuilderPage } from '../pages/notifications/AutomationBuilderPage';
import { PreferencesLogsPage } from '../pages/notifications/PreferencesLogsPage';

export const router = createBrowserRouter([
  // Public Auth Routes
  {
    element: (
      <AuthLayout>
        <Outlet />
      </AuthLayout>
    ),
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
    ],
  },

  // Protected App Routes
  {
    element: <AppLayout />,
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/analytics', element: <AnalyticsPage /> },
      { path: '/ai', element: <AIOverviewPage /> },
      { path: '/ai/business-understanding', element: <BusinessUnderstandingPage /> },
      { path: '/ai/behaviour', element: <BehaviourAnalysisPage /> },
      { path: '/ai/recommendations', element: <RecommendationsPage /> },
      { path: '/ai/personalization', element: <PersonalizationPage /> },
      { path: '/ai/insights', element: <BusinessInsightsPage /> },
      { path: '/notifications', element: <NotificationOverviewPage /> },
      { path: '/notifications/settings', element: <CommunicationSettingsPage /> },
      { path: '/notifications/templates', element: <TemplatesPage /> },
      { path: '/notifications/team', element: <TeamManagementPage /> },
      { path: '/notifications/leads', element: <LeadAssignmentPage /> },
      { path: '/notifications/automations', element: <AutomationBuilderPage /> },
      { path: '/notifications/preferences', element: <PreferencesLogsPage /> },
      { path: '/websites', element: <WebsitesListPage /> },
      { path: '/websites/new', element: <OnboardingPage /> },
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/websites/:id', element: <WebsiteDetailsPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/admin', element: <AdminPortalPage /> },
      { path: '/', element: <Navigate to="/dashboard" replace /> },
    ],
  },

  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);
