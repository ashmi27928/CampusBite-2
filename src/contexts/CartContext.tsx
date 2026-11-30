import React, { createContext, useContext, useState, useEffect } from 'react'
import type { Cart, MenuItem } from '@/types/database'

interface CartContextType {
  cart: Cart | null
  addItem: (menuItem: MenuItem, outletId: string, outletName: string) => 'added' | 'confirm_switch'
  confirmSwitchOutlet: (menuItem: MenuItem, outletId: string, outletName: string) => void
  removeItem: (menuItemId: string) => void
  updateQuantity: (menuItemId: string, quantity: number) => void
  clearCart: () => void
  replaceCart: (cart: Cart) => void
  totalItems: number
  subtotal: number
  pendingSwitchItem: { menuItem: MenuItem; outletId: string; outletName: string } | null
  cancelSwitchOutlet: () => void
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_KEY = 'campusbite_cart'

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(() => {
    try {
      const saved = localStorage.getItem(CART_KEY)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [pendingSwitchItem, setPendingSwitchItem] = useState<{ menuItem: MenuItem; outletId: string; outletName: string } | null>(null)

  useEffect(() => {
    if (cart) {
      localStorage.setItem(CART_KEY, JSON.stringify(cart))
    } else {
      localStorage.removeItem(CART_KEY)
    }
  }, [cart])

  function addItem(menuItem: MenuItem, outletId: string, outletName: string): 'added' | 'confirm_switch' {
    if (cart && cart.outletId !== outletId) {
      setPendingSwitchItem({ menuItem, outletId, outletName })
      return 'confirm_switch'
    }
    doAddItem(menuItem, outletId, outletName)
    return 'added'
  }

  function doAddItem(menuItem: MenuItem, outletId: string, outletName: string) {
    setCart(prev => {
      if (!prev || prev.outletId !== outletId) {
        return { outletId, outletName, items: [{ menuItem, quantity: 1 }] }
      }
      const existing = prev.items.find(i => i.menuItem.id === menuItem.id)
      if (existing) {
        return { ...prev, items: prev.items.map(i => i.menuItem.id === menuItem.id ? { ...i, quantity: i.quantity + 1 } : i) }
      }
      return { ...prev, items: [...prev.items, { menuItem, quantity: 1 }] }
    })
  }

  function confirmSwitchOutlet(menuItem: MenuItem, outletId: string, outletName: string) {
    setCart(null)
    setTimeout(() => doAddItem(menuItem, outletId, outletName), 0)
    setPendingSwitchItem(null)
  }

  function cancelSwitchOutlet() {
    setPendingSwitchItem(null)
  }

  function removeItem(menuItemId: string) {
    setCart(prev => {
      if (!prev) return null
      const items = prev.items.filter(i => i.menuItem.id !== menuItemId)
      return items.length === 0 ? null : { ...prev, items }
    })
  }

  function updateQuantity(menuItemId: string, quantity: number) {
    if (quantity <= 0) {
      removeItem(menuItemId)
      return
    }
    setCart(prev => {
      if (!prev) return null
      return { ...prev, items: prev.items.map(i => i.menuItem.id === menuItemId ? { ...i, quantity } : i) }
    })
  }

  function clearCart() {
    setCart(null)
  }

  const totalItems = cart?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0
  const subtotal = cart?.items.reduce((sum, i) => sum + i.menuItem.price * i.quantity, 0) ?? 0

  return (
    <CartContext.Provider value={{ cart, replaceCart: setCart, addItem, confirmSwitchOutlet, removeItem, updateQuantity, clearCart, totalItems, subtotal, pendingSwitchItem, cancelSwitchOutlet }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}
