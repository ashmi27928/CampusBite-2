declare global { interface Window { Razorpay?: new (opts: Record<string, unknown>) => { open(): void; on(ev: string, cb: (r: unknown) => void): void } } }

export function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true)
  return new Promise(res => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => res(true); s.onerror = () => res(false)
    document.body.appendChild(s)
  })
}

export interface RazorpaySuccess { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }

/** Opens Razorpay checkout. Resolves with the (untrusted) response that must be verified server-side, or null if dismissed/failed. */
export async function openRazorpay(o: { keyId: string; orderId: string; amountPaise: number; name: string; email?: string }): Promise<RazorpaySuccess | null> {
  if (!(await loadRazorpay()) || !window.Razorpay) return null
  return new Promise(resolve => {
    const rz = new window.Razorpay!({
      key: o.keyId, order_id: o.orderId, amount: o.amountPaise, currency: 'INR', name: 'CampusBite', prefill: { email: o.email },
      handler: (r: RazorpaySuccess) => resolve(r), modal: { ondismiss: () => resolve(null) },
    })
    rz.on('payment.failed', () => resolve(null))
    rz.open()
  })
}
