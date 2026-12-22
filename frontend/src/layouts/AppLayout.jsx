import { useCallback, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/useAuth.js'
import Sidebar from '../shared/components/Sidebar.jsx'
import Topbar from '../shared/components/Topbar.jsx'
import { confirmLogout, showLogoutToast } from '../shared/utils/confirmLogout.js'
import useNotifications from '../features/notifications/useNotifications.js'
import useNotificationSound from '../features/notifications/useNotificationSound.js'
import useNotificationAlerts from '../features/notifications/useNotificationAlerts.js'

export default function AppLayout() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const { query, notifications, unreadCount, markRead, markAllRead, markingRead } = useNotifications({ poll: true })
  const sound = useNotificationSound(auth.user?.id)
  const openNotification = useCallback((notification) => {
    if (!notification.read) markRead(notification.id)
    if (notification.to) navigate(notification.to)
  }, [markRead, navigate])
  useNotificationAlerts({ userId: auth.user?.id, query, notifications, onOpen: openNotification, playCritical: sound.playCritical })

  async function handleSignOut() {
    const confirmed = await confirmLogout({
      displayName: auth.user?.displayName,
      role: auth.user?.role,
    })
    if (!confirmed) return

    if (auth.logout) {
      await auth.logout()
    } else if (auth.signOut) {
      await auth.signOut()
    } else if (auth.clearSession) {
      await auth.clearSession()
    }
    showLogoutToast()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen flex overflow-x-hidden bg-zinc-50 text-zinc-950">
      <Sidebar
        role={auth.user?.role}
        permissions={auth.identity?.permissions}
        departmentId={auth.user?.departmentId}
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
      />

      <div className={`flex-1 flex flex-col min-w-0 min-h-screen transition-[margin-left] duration-200 ease-in-out motion-reduce:transition-none ${isSidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'}`}>
        <Topbar
          user={auth.user}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onSignOut={handleSignOut}
          notifications={notifications}
          notificationUnreadCount={unreadCount}
          onMarkAllRead={markAllRead}
          markingNotificationsRead={markingRead}
          onOpenNotification={openNotification}
          notificationError={query.isError}
          notificationsLoading={query.isPending}
          soundEnabled={sound.enabled}
          onToggleNotificationSound={sound.toggle}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1480px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
