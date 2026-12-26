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
import {
  getRoleBasePath,
  hasAnyCapability,
  hasTechnicianWorkspaceAccess,
  normalizeRole,
  ROLES,
} from '../shared/config/navigation.js'
import Spinner from '../shared/components/Spinner.jsx'
import { routeMeta } from './routeMeta.js'

import AdminOverviewPage from '../pages/admin/AdminOverviewPage.jsx'
import AdminAuditLogsPage from '../pages/admin/AdminAuditLogsPage.jsx'
import TicketsListPage from '../pages/TicketsListPage.jsx'
import TicketDetailsPage from '../pages/TicketDetailsPage.jsx'
import SubmitRequestPage from '../pages/SubmitRequestPage.jsx'

import AllAssetsPage from '../pages/AllAssetsPage.jsx'
import AssetDetailsPage from '../pages/AssetDetailsPage.jsx'
import AssignedAssetsPage from '../pages/AssignedAssetsPage.jsx'
import AssetTransfersPage from '../pages/AssetTransfersPage.jsx'
import MaintenanceRecordsPage from '../pages/MaintenanceRecordsPage.jsx'

import EmployeesPage from '../pages/EmployeesPage.jsx'
import EmployeeDetailPage from '../pages/EmployeeDetailPage.jsx'
import EmployeeRecordPage from '../pages/EmployeeRecordPage.jsx'
import ReportsPage from '../pages/ReportsPage.jsx'
import NotificationsPage from '../pages/NotificationsPage.jsx'
import EmployeeOverviewPage from '../pages/employee/EmployeeOverviewPage.jsx'

import TechnicianOverviewPage from '../pages/IT_staff/TechnicianOverviewPage.jsx'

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

function RoleWorkspaceGuard({ role }) {
  const { user, identity } = useAuth()
  const normalizedUserRole = normalizeRole(user?.role)

  if (normalizedUserRole === role) {
    return <Outlet />
  }

  if (
    role === ROLES.TECHNICIAN &&
    normalizedUserRole === ROLES.ADMIN &&
    hasTechnicianWorkspaceAccess(identity?.permissions)
  ) {
    return <Outlet />
  }

  return <Navigate to={`${getRoleBasePath(user?.role)}/overview`} replace />
}

function TechnicianCapabilityGuard({ anyOf, departmentScoped = false }) {
  const auth = useAuth()
  const hasAccess = hasAnyCapability(
    auth.identity?.permissions,
    anyOf,
    departmentScoped ? auth.user?.departmentId : undefined,
  )

  if (!hasAccess) return <Navigate to="/technician" replace />
  return <Outlet />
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
          <Route path="/login" element={<SignInPage />} />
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
              <Route
                path="/admin"
                element={<RoleWorkspaceGuard role={ROLES.ADMIN} />}
              >
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="settings" element={<SecurityPage />} />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="employees/:id" element={<EmployeeDetailPage />} />
                <Route path="tickets/:recordId" element={<EmployeeRecordPage kind="tickets" />} />
                <Route path="assets/:recordId" element={<EmployeeRecordPage kind="assets" />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="*" element={<Navigate to="/admin/overview" replace />} />
              </Route>

              <Route
                path="/technician"
                element={<RoleWorkspaceGuard role={ROLES.TECHNICIAN} />}
              >
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<TechnicianOverviewPage />} />
                <Route
                  element={
                    <TechnicianCapabilityGuard
                      anyOf={['support', 'ticket_triage', 'department_supervise']}
                    />
                  }
                >
                  <Route path="tickets" element={<TicketsListPage />} />
                  <Route path="tickets/:ticketId" element={<TicketDetailsPage />} />
                </Route>
                <Route
                  element={<TechnicianCapabilityGuard anyOf={['support']} />}
                >
                  <Route path="my-tickets" element={<TicketsListPage onlyAssignedToMe />} />
                </Route>
                <Route path="submit-request" element={<SubmitRequestPage />} />
                <Route
                  element={
                    <TechnicianCapabilityGuard
                      anyOf={['asset_manage', 'asset_view', 'support', 'department_supervise']}
                      departmentScoped
                    />
                  }
                >
                  <Route path="assets" element={<AllAssetsPage />} />
                  <Route path="assets/:assetTag" element={<AssetDetailsPage />} />
                </Route>
                <Route path="assigned-assets" element={<AssignedAssetsPage />} />
                <Route
                  element={<TechnicianCapabilityGuard anyOf={['asset_manage']} departmentScoped />}
                >
                  <Route path="asset-transfers" element={<AssetTransfersPage />} />
                  <Route path="maintenance" element={<MaintenanceRecordsPage />} />
                </Route>
                <Route
                  element={
                    <TechnicianCapabilityGuard
                      anyOf={['reporting_read']}
                      departmentScoped
                    />
                  }
                >
                  <Route path="reports" element={<ReportsPage />} />
                </Route>
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="settings" element={<SecurityPage />} />
                <Route path="*" element={<Navigate to="/technician" replace />} />
              </Route>

              <Route
                path="/employee"
                element={<RoleWorkspaceGuard role={ROLES.EMPLOYEE} />}
              >
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<EmployeeOverviewPage />} />
                <Route path="tickets" element={<TicketsListPage />} />
                <Route path="tickets/:ticketId" element={<TicketDetailsPage />} />
                <Route path="submit-request" element={<SubmitRequestPage />} />
                <Route path="assigned-assets" element={<AssignedAssetsPage />} />
                <Route path="assets" element={<Navigate to="assigned-assets" replace />} />
                <Route path="assets/:assetTag" element={<AssetDetailsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="settings" element={<SecurityPage />} />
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
