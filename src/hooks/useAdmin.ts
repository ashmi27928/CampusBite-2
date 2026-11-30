import { useQuery } from '@tanstack/react-query'
import { getAdminOrders, getAnalyticsOrders, getCounts, getOutletVendors, getProfiles, getSettings, type OrderFilters } from '@/services/admin'
import { getAllOutlets } from '@/services/outlets'
import type { UserRole } from '@/types/database'

export const useCounts = () => useQuery({ queryKey: ['admin-counts'], queryFn: getCounts })
export const useAnalyticsOrders = (days = 30) => useQuery({ queryKey: ['admin-analytics', days], queryFn: () => getAnalyticsOrders(days), staleTime: 60_000 })
export const useAdminOrders = (f: OrderFilters) => useQuery({ queryKey: ['admin-orders', f], queryFn: () => getAdminOrders(f) })
export const useProfiles = (role: UserRole) => useQuery({ queryKey: ['admin-profiles', role], queryFn: () => getProfiles(role) })
export const useAdminOutlets = () => useQuery({ queryKey: ['admin-outlets'], queryFn: getAllOutlets })
export const useOutletVendors = () => useQuery({ queryKey: ['admin-outlet-vendors'], queryFn: getOutletVendors })
export const useSettings = () => useQuery({ queryKey: ['admin-settings'], queryFn: getSettings })
