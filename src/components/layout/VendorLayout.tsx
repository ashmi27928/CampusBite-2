import { Outlet } from 'react-router-dom'
import { BarChart3, ChefHat, ClipboardList, LayoutDashboard, Settings, UtensilsCrossed } from 'lucide-react'
import { useVendorOutlets } from '@/hooks/useVendor'
import { DashboardShell } from './DashboardShell'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import type { Outlet as OutletT } from '@/types/database'

const nav = [
  { to: '/vendor/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/vendor/orders', label: 'Orders', icon: ClipboardList },
  { to: '/vendor/kitchen', label: 'Kitchen', icon: ChefHat },
  { to: '/vendor/menu', label: 'Menu', icon: UtensilsCrossed },
  { to: '/vendor/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/vendor/settings', label: 'Settings', icon: Settings },
]
export type VendorCtx = { outlet: OutletT }

export function VendorLayout() {
  const { data: outlets, isLoading, isError, refetch } = useVendorOutlets()
  const outlet = outlets?.[0] // a vendor is bound to their assigned outlet(s); first one is used
  return (
    <DashboardShell nav={nav} home="/vendor/dashboard" subtitle={outlet?.name}>
      {isLoading ? <Skeleton className="h-40" />
        : isError ? <ErrorState onRetry={() => refetch()} />
        : !outlet ? <EmptyState title="No outlet assigned" hint="Ask a campus admin to assign your account to an outlet." />
        : <Outlet context={{ outlet } satisfies VendorCtx} />}
    </DashboardShell>
  )
}
