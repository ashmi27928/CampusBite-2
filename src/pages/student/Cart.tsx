import { Link } from 'react-router-dom'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useCart } from '@/contexts/CartContext'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/States'
import { FoodImage } from '@/components/common/FoodImage'
import { formatCurrency } from '@/lib/utils'

export default function Cart() {
  const { cart, updateQuantity, removeItem, clearCart, subtotal } = useCart()
  if (!cart) return <div className="mx-auto max-w-2xl p-4"><EmptyState title="Your cart is empty" hint="Add something delicious from an outlet." action={<Button asChild size="sm"><Link to="/outlets">Browse outlets</Link></Button>} /></div>
  return (
    <div className="mx-auto max-w-2xl p-4">
      <div className="flex items-center justify-between"><h1 className="font-display text-2xl font-bold">Your cart</h1><button className="text-sm text-error" onClick={clearCart}>Clear</button></div>
      <p className="text-sm text-brown">from <Link className="font-medium text-primary" to={`/outlets/${cart.outletId}`}>{cart.outletName}</Link></p>
      <ul className="mt-4 space-y-3">
        {cart.items.map(({ menuItem: m, quantity }) => (
          <li key={m.id} className="flex items-center gap-3 rounded-xl border border-border bg-white p-3">
            <FoodImage src={m.image_url} alt={m.name} className="h-16 w-16 rounded-lg" />
            <div className="min-w-0 flex-1"><p className="font-medium">{m.name}</p><p className="text-sm text-brown">{formatCurrency(m.price)} · {m.preparation_minutes} min</p></div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" aria-label="Decrease" onClick={() => updateQuantity(m.id, quantity - 1)}><Minus className="h-4 w-4" /></Button>
              <span className="w-5 text-center font-semibold">{quantity}</span>
              <Button size="sm" aria-label="Increase" onClick={() => updateQuantity(m.id, quantity + 1)}><Plus className="h-4 w-4" /></Button>
            </div>
            <button aria-label={`Remove ${m.name}`} className="p-2 text-brown hover:text-error" onClick={() => removeItem(m.id)}><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-xl border border-border bg-white p-4">
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
        <p className="mt-1 text-xs text-brown">Any platform fee and final prices are confirmed by the server at checkout.</p>
      </div>
      <Button asChild className="mt-4 w-full" size="lg"><Link to="/student/checkout">Choose pickup time</Link></Button>
    </div>
  )
}
