import type { OrderStatus } from '@/types/database'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { getStudentOrders, getOrder, updateOrderStatus, cancelOrder } from '@/services/orders'
import { useAuth } from '@/contexts/AuthContext'

export function useStudentOrders() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['student-orders', user?.id],
    queryFn: () => getStudentOrders(user!.id),
    enabled: !!user,
  })

  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel('student-orders-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `student_id=eq.${user.id}`
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['student-orders', user.id] })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, queryClient])

  return query
}

export function useOrder(orderId: string) {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder(orderId),
    enabled: !!orderId,
    refetchInterval: 15_000, // fallback if the realtime connection drops
  })

  useEffect(() => {
    if (!orderId) return
    const channel = supabase
      .channel(`order-${orderId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['order', orderId] })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [orderId, queryClient])

  return query
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, status, reason }: { orderId: string; status: OrderStatus; reason?: string }) =>
      updateOrderStatus(orderId, status, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vendor-orders'] })
  })
}

export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (orderId: string) => cancelOrder(orderId),
    onSuccess: (_, orderId) => {
      queryClient.invalidateQueries({ queryKey: ['student-orders'] })
      queryClient.invalidateQueries({ queryKey: ['order', orderId] })
    }
  })
}
