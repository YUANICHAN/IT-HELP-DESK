import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import FoundationPage from '../pages/FoundationPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import SignInPage from '../pages/SignInPage.jsx'
import ChangePasswordPage from '../pages/ChangePasswordPage.jsx'
import SecurityPage from '../pages/SecurityPage.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'
import AppLayout from '../layouts/AppLayout.jsx'
import RequireAuth from '../features/auth/RequireAuth.jsx'
import RequirePasswordChangeComplete from '../features/auth/RequirePasswordChangeComplete.jsx'
import AuthProvider from '../features/auth/AuthProvider.jsx'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath } from '../shared/config/navigation.js'
import Spinner from '../shared/components/Spinner.jsx'
import { routeMeta } from './routeMeta.js'

import AdminOverviewPage from '../pages/admin/AdminOverviewPage.jsx'

const ComponentPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../dev/ComponentPreviewPage.jsx'))
  : null

function AuthBoundary() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}

/**
 * Automatically sends the signed-in user to their role's dashboard
 * (e.g. /admin/overview, /it-staff/overview, or /employee/overview)
 */
function RoleHomeRedirect() {
  const { user } = useAuth()
  const basePath = getRoleBasePath(user?.role)
  return <Navigate to={`${basePath}/overview`} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      {ComponentPreviewPage ? (
        <Route
          path={routeMeta.componentPreview.path}
          element={
            <Suspense
              fallback={
                <main aria-label="Loading component gallery">
                  <Spinner label="Loading component gallery" size="large" />
                </main>
              }
            >
              <ComponentPreviewPage />
            </Suspense>
          }
        />
      ) : null}

      <Route element={<AuthBoundary />}>
        {/* Public & Password-Change Auth Shell */}
        <Route element={<AuthLayout />}>
          <Route path={routeMeta.signIn.path} element={<SignInPage />} />
          <Route element={<RequireAuth />}>
            <Route
              path={routeMeta.changePassword.path}
              element={<ChangePasswordPage />}
            />
          </Route>
        </Route>

        {/* Protected Application Shell (Sidebar + Topbar) */}
        <Route element={<RequireAuth />}>
          <Route element={<RequirePasswordChangeComplete />}>
            <Route element={<AppLayout />}>
              {/* Root '/' redirects to the user's role overview */}
              <Route path="/" element={<RoleHomeRedirect />} />

              {/* Existing protected pages */}
              <Route path={routeMeta.foundation.path} element={<FoundationPage />} />
              <Route path={routeMeta.security.path} element={<SecurityPage />} />

              {/* Administrator Routes (/admin/...) */}
              <Route path="/admin">
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="settings" element={<SecurityPage />} />
                
                {/* Add your pages/admin/* components here as you build them: */}
                {/* <Route path="overview" element={<AdminDashboardPage />} /> */}
                {/* <Route path="tickets" element={<AllTicketsPage />} /> */}
                {/* <Route path="tickets/:ticketId" element={<TicketDetailsPage />} /> */}
                {/* <Route path="my-tickets" element={<MyAssignedTicketsPage />} /> */}
                {/* <Route path="submit-request" element={<SubmitRequestPage />} /> */}
                {/* <Route path="assets" element={<AllAssetsPage />} /> */}
                {/* <Route path="assets/:assetTag" element={<AssetDetailsPage />} /> */}
                {/* <Route path="assigned-assets" element={<AssignedAssetsPage />} /> */}
                {/* <Route path="asset-transfers" element={<AssetTransfersPage />} /> */}
                {/* <Route path="maintenance" element={<MaintenanceRecordsPage />} /> */}
                {/* <Route path="employees" element={<EmployeesPage />} /> */}
                {/* <Route path="reports" element={<ReportsPage />} /> */}
                {/* <Route path="notifications" element={<NotificationsPage />} /> */}
                {/* <Route path="settings" element={<SettingsPage />} /> */}
              </Route>

              {/* IT Staff Routes (/it-staff/...) */}
              <Route path="/it-staff">
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<FoundationPage />} />
                <Route path="settings" element={<SecurityPage />} />
                {/* Add your pages/IT_staff/* components here */}
              </Route>

              {/* Employee Routes (/employee/...) */}
              <Route path="/employee">
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<FoundationPage />} />
                <Route path="settings" element={<SecurityPage />} />
                {/* Add your pages/employee/* components here */}
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path={routeMeta.notFound.path} element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}