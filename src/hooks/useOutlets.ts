import { useQuery } from '@tanstack/react-query'
import { getOutletsWithStats, getOutlets, getOutlet, getOutletWithMenu, getAllOutlets } from '@/services/outlets'

export function useOutlets() {
  return useQuery({ queryKey: ['outlets'], queryFn: getOutlets })
}

export function useOutlet(id: string) {
  return useQuery({ queryKey: ['outlet', id], queryFn: () => getOutlet(id), enabled: !!id })
}

export function useOutletWithMenu(id: string) {
  return useQuery({ queryKey: ['outlet-menu', id], queryFn: () => getOutletWithMenu(id), enabled: !!id })
}

export function useAllOutlets() {
  return useQuery({ queryKey: ['all-outlets'], queryFn: getAllOutlets })
}

export function useOutletsWithStats() {
  return useQuery({ queryKey: ['outlets-stats'], queryFn: getOutletsWithStats })
}
