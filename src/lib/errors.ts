const MESSAGES: Record<string, string> = {
  SLOT_FULL: 'That pickup slot just filled up. Please pick another time.',
  SLOT_IN_PAST: 'That pickup time has passed. Please choose a later slot.',
  OUTLET_CLOSED: 'This outlet is temporarily closed.',
  OUTLET_UNAVAILABLE: 'This outlet is not accepting orders.',
  ITEM_UNAVAILABLE: 'An item in your cart is no longer available. Please review your cart.',
  KITCHEN_CAPACITY_EXCEEDED: 'The kitchen is at capacity for that slot. Try a different time.',
  RATE_LIMITED: 'Too many attempts. Please wait a minute and try again.',
  UNAUTHENTICATED: 'Please log in again.',
  ACCOUNT_SUSPENDED: 'Your account is suspended. Contact the campus admin.',
  CANNOT_CANCEL_AFTER_PREPARATION: 'This order is already being prepared and can no longer be cancelled.',
  CANCELLATION_WINDOW_CLOSED: 'It is too close to pickup time to cancel this order.',
  AWAITING_PAYMENT: 'Your QR code appears once payment is confirmed.',
  NOT_ELIGIBLE: 'No pickup code is available for this order.',
  REASON_REQUIRED: 'Please enter a reason for rejecting this order.',
  INVALID_TRANSITION: 'That status change is not allowed for this order.',
  FORBIDDEN: 'You are not authorised to do that.',
  INVALID_SIGNATURE: 'We could not verify that payment. If money was deducted it will be refunded.',
  NOT_PAYABLE: 'This order can no longer be paid online. It may have expired or already been paid.',
}

/** Turns Supabase function / RPC errors into a short user-facing message. Never leaks raw SQL text. */
export async function friendlyError(err: unknown): Promise<{ code: string; message: string }> {
  let raw = (err as { message?: string })?.message ?? 'UNKNOWN'
  const ctx = (err as { context?: Response })?.context
  if (ctx && typeof ctx.json === 'function') {
    try { raw = (await ctx.clone().json())?.error ?? raw } catch { /* keep raw */ }
  }
  const [head, custom] = raw.split('|')
  const code = head.split(':')[0].trim()
  // Server sentences (e.g. verify-pickup: 'Order is not ready yet…') are already user-facing; codes without a mapping are not.
  const sentence = !custom && !MESSAGES[code] && /\s/.test(raw) && !/(violates|duplicate key|syntax|relation|column)/i.test(raw) ? raw : undefined
  return { code, message: custom ?? MESSAGES[code] ?? sentence ?? 'Something went wrong. Please try again.' }
}
