import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useCart } from '@/contexts/CartContext'
import { getCurrentMenuItems } from '@/services/orders'
import { formatCurrency } from '@/lib/utils'
import type { CartItem, OrderWithDetails } from '@/types/database'

/** Rebuild the cart from CURRENT menu data: unavailable items are dropped, price changes are reported. */
export function useOrderAgain() {
  const { replaceCart } = useCart()
  const nav = useNavigate()
  return async function orderAgain(o: OrderWithDetails) {
    try {
      const current = await getCurrentMenuItems(o.order_items.map(i => i.menu_item_id))
      const items: CartItem[] = [], dropped: string[] = [], changed: string[] = []
      for (const oi of o.order_items) {
        const m = current.find(c => c.id === oi.menu_item_id)
        if (!m || !m.is_available) { dropped.push(oi.item_name_snapshot); continue }
        if (Number(m.price) !== Number(oi.unit_price_snapshot)) changed.push(`${m.name} is now ${formatCurrency(m.price)}`)
        items.push({ menuItem: m, quantity: oi.quantity })
      }
      if (!items.length) return toast.error('None of these items are available right now.')
      replaceCart({ outletId: o.outlet_id, outletName: o.outlet.name, items })
      if (dropped.length) toast(`Unavailable and skipped: ${dropped.join(', ')}`, { icon: '⚠️' })
      if (changed.length) toast(`Price updated: ${changed.join('; ')}`, { icon: 'ℹ️' })
      nav('/student/cart')
    } catch { toast.error('Could not check the menu. Try again.') }
  }
}
