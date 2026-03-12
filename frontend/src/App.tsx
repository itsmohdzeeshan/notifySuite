import { BrowserRouter as Router, Routes, Route, Navigate, useParams, Outlet } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './contexts/AuthContext'
import { useAuth } from './contexts/AuthContext'
import { ProjectProvider } from './contexts/ProjectContext'
import { ToastProvider } from './contexts/ToastContext'
import { TourProvider } from './contexts/TourContext'
import { Tour } from './components/Tour'
import { deploymentConfig, isFeatureEnabled } from './config/deployment'

// Layouts
import DashboardLayout from './layouts/DashboardLayout'

// Pages
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import VerifyEmail from './pages/auth/VerifyEmail'
import VerifyPhone from './pages/auth/VerifyPhone'
import GoogleCallback from './pages/auth/GoogleCallback'
import PrivacyPolicy from './pages/legal/PrivacyPolicy'
import TermsOfUse from './pages/legal/TermsOfUse'
import Dashboard from './pages/dashboard/Dashboard'
import Analytics from './pages/dashboard/Analytics'
import Events from './pages/dashboard/Events'
import Projects from './pages/dashboard/Projects'
import UniversalSettings from './pages/dashboard/UniversalSettings'
import ProjectSettings from './pages/dashboard/ProjectSettings'
import Compose from './pages/dashboard/Compose'
import FileOps from './pages/dashboard/FileOps'
import NotificationsPage from './pages/tenantNotificaitons/NotificationsPage'
import Pricing from './pages/pricing/Pricing'
import BillingManagement from './pages/billing/BillingManagement'
import Scheduled from './pages/dashboard/Scheduled'
import Archive from './pages/dashboard/Archive'
import Templates from './pages/management/Templates'
import Subscribers from './pages/management/Subscribers'
import Tags from './pages/management/Tags'
import Campaigns from './pages/management/Campaigns'
import CreateCampaign from './pages/management/CreateCampaign'
import CampaignDetails from './pages/management/CampaignDetails'
import NotificationOnboardingPage from './pages/NotificationOnboardingPage'
import CampaignAnalytics from './pages/management/CampaignAnalytics';
import CampaignEvents from './pages/management/CampaignEvents';
import SuperAdminDashboard from './pages/admin/SuperAdminDashboard';
import SuperAdminGuard from './components/auth/SuperAdminGuard';

const queryClient = new QueryClient()

// Loading fallback component
function LoadingSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500"></div>
    </div>
  )
}

// Protected Route component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  try {
    const { currentUser, loading } = useAuth()

    if (loading) {
      return <LoadingSpinner />
    }

    if (!currentUser) {
      return <Navigate to="/login" replace />
    }

    return <>{children}</>
  } catch (error) {
    console.error('Error in ProtectedRoute:', error);
    return <LoadingSpinner />
  }
}

// Public Route component - redirects to projects if already logged in
function PublicRoute({ children }: { children: React.ReactNode }) {
  try {
    const { currentUser, loading } = useAuth()

    if (loading) {
      return <LoadingSpinner />
    }

    if (currentUser) {
      return <Navigate to="/projects" replace />
    }

    return <>{children}</>
  } catch (error) {
    console.error('Error in PublicRoute:', error);
    return <LoadingSpinner />
  }
}

// ProjectRoutes component to handle project-specific routes
function ProjectRoutes() {
  const { projectId } = useParams();
  return (
    <ProjectProvider projectId={projectId}>
      <Outlet />
    </ProjectProvider>
  );
}

function App() {
  return (
    <Router>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <TourProvider>
              <div className="relative min-h-screen bg-gray-50 overflow-hidden">
                {/* SVG Pattern Background */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ zIndex: 0 }}
                  aria-hidden="true">
                  <defs>
                    <pattern
                      id="grid"
                      width="40"
                      height="40"
                      patternUnits="userSpaceOnUse"
                    >
                      <rect x="0" y="0" width="40" height="40" fill="none" />
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="#f7f7f7"
                        strokeWidth="1"
                      />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>
                {/* App Content */}
                <div className="relative z-10">
                  <Routes>
                    {/* Public Routes */}
                    <Route
                      path="/login"
                      element={
                        <PublicRoute>
                          <Login />
                        </PublicRoute>
                      }
                    />

                    {/* Conditional SaaS-only routes */}
                    {isFeatureEnabled("userRegistration") && (
                      <>
                        <Route
                          path="/register"
                          element={
                            <PublicRoute>
                              <Register />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/forgot-password"
                          element={
                            <PublicRoute>
                              <ForgotPassword />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/reset-password/:token"
                          element={
                            <PublicRoute>
                              <ResetPassword />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/reset-password"
                          element={
                            <PublicRoute>
                              <ResetPassword />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/verify-phone"
                          element={
                            <PublicRoute>
                              <VerifyPhone />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/verify-email"
                          element={
                            <PublicRoute>
                              <VerifyEmail />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/auth/callback"
                          element={
                            <PublicRoute>
                              <GoogleCallback />
                            </PublicRoute>
                          }
                        />
                      </>
                    )}

                    {/* Legal Pages - Always Public */}
                    <Route path="/privacy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<TermsOfUse />} />

                    {/* Protected Routes */}
                    <Route
                      path="/"
                      element={
                        <ProtectedRoute>
                          <DashboardLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route
                        index
                        element={<Navigate to="/projects" replace />}
                      />
                      <Route path="projects" element={<Projects />} />
                      {/* Project-specific routes */}
                      <Route
                        path="projects/:projectId"
                        element={<ProjectRoutes />}
                      >
                        <Route index element={<Dashboard />} />
                        {/* Onboarding Route (public or protected as needed) */}
                        <Route
                          path="configure"
                          element={<NotificationOnboardingPage />}
                        />
                        {/* <Route path="api-keys" element={<APIKeys />} /> */}
                        <Route path="analytics" element={<Analytics />} />
                        <Route path="events" element={<Events />} />
                        <Route path="settings" element={<ProjectSettings />} />
                        <Route path="compose" element={<Compose />} />
                        {/* Campaign routes */}
                        <Route path="campaigns" element={<Campaigns />} />
                        <Route
                          path="campaigns/new"
                          element={<CreateCampaign />}
                        />
                        <Route
                          path="campaigns/:campaignId"
                          element={<CampaignDetails />}
                        />
                        <Route
                          path="campaigns/:campaignId/stats"
                          element={<div>Campaign Stats Page</div>}
                        />
                        <Route
                          path="campaigns/:campaignId/events"
                          element={<CampaignEvents />}
                        />
                        <Route
                          path="campaigns/analytics"
                          element={<CampaignAnalytics />}
                        />
                        {/* Notification routes */}
                        <Route path="notifications">
                          <Route index element={<NotificationsPage />} />
                          <Route path="scheduled" element={<Scheduled />} />
                          <Route path="archive" element={<Archive />} />
                        </Route>
                        {/* Management routes */}
                        <Route path="templates" element={<Templates />} />
                        <Route path="subscribers" element={<Subscribers />} />
                        <Route path="tags" element={<Tags />} />
                        <Route path="file-ops" element={<FileOps />} />
                      </Route>
                      {/* Global routes */}
                      <Route path="settings" element={<UniversalSettings />} />

                      {/* Conditional SaaS-only routes */}
                      {isFeatureEnabled("billing") && (
                        <Route path="pricing" element={<Pricing />}>
                          {/* <Route path="billing" element={<BillingManagement />} /> */}
                        </Route>
                      )}

                      <Route
                        path="notifications"
                        element={<NotificationsPage />}
                      />
                    </Route>

                    {/* Super Admin Routes - Secret endpoint */}
                    <Route
                      path="super-admin"
                      element={
                        <SuperAdminGuard>
                          <SuperAdminDashboard />
                        </SuperAdminGuard>
                      }
                    />

                    {/* Catch all route for 404 */}
                    <Route
                      path="*"
                      element={
                        <div className="min-h-screen flex items-center justify-center text-2xl text-gray-500">
                          404 - Page Not Found
                        </div>
                      }
                    />
                  </Routes>
                </div>
              </div>
              <Tour />
            </TourProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </Router>
  );
}

export default App 