import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Skeleton } from '@/components/ui/skeleton'
import type { UserRole } from '@/types/database'

export function homeForRole(role: UserRole | null | undefined): string {
  if (role === 'admin') return '/admin/dashboard'
  if (role === 'vendor') return '/vendor/dashboard'
  return '/student/dashboard'
}

/** UX-only guard. Real enforcement is Row Level Security + SECURITY DEFINER functions in Postgres. */
export function RequireRole({ allow }: { allow: UserRole[] }) {
  const { user, role, loading, profile } = useAuth()
  const loc = useLocation()
  if (loading || (user && !profile)) return <div className="p-8"><Skeleton className="h-8 w-48" /></div>
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (!role || !allow.includes(role)) return <Navigate to={homeForRole(role)} replace />
  return <Outlet />
}

export function RedirectIfAuthed() {
  const { user, role, loading } = useAuth()
  if (loading) return null
  if (user && role) return <Navigate to={homeForRole(role)} replace />
  return <Outlet />
}
