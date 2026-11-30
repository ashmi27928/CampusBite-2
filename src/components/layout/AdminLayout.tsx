import { Outlet } from 'react-router-dom'
import { BarChart3, ClipboardList, GraduationCap, LayoutDashboard, MessageSquare, Settings, Store, Users } from 'lucide-react'
import { DashboardShell } from './DashboardShell'

const nav = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/outlets', label: 'Outlets', icon: Store },
  { to: '/admin/vendors', label: 'Vendors', icon: Users },
  { to: '/admin/students', label: 'Students', icon: GraduationCap },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/feedback', label: 'Feedback', icon: MessageSquare },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]
export function AdminLayout() {
  return <DashboardShell nav={nav} home="/admin/dashboard" subtitle="Admin"><Outlet /></DashboardShell>
}
