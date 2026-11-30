import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { getFeedback, submitFeedback } from '@/services/student'
import { Button } from '@/components/ui/button'

export function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <div role={onChange ? 'radiogroup' : 'img'} aria-label={onChange ? 'Rating' : `${value} out of 5 stars`} className="flex gap-1">
      {[1, 2, 3, 4, 5].map(n => onChange
        ? <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)}><Star className={`h-7 w-7 ${n <= value ? 'fill-primary text-primary' : 'text-border'}`} /></button>
        : <Star key={n} className={`h-4 w-4 ${n <= value ? 'fill-primary text-primary' : 'text-border'}`} />)}
    </div>
  )
}

export function FeedbackForm({ orderId, outletId }: { orderId: string; outletId: string }) {
  const { user } = useAuth(), qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['feedback', orderId], queryFn: () => getFeedback(orderId) })
  const [rating, setRating] = useState(0), [comment, setComment] = useState(''), [busy, setBusy] = useState(false)
  if (isLoading) return null
  if (data) return <div className="rounded-xl border border-border bg-white p-4"><p className="mb-2 text-sm font-semibold">Your feedback</p><Stars value={data.rating} />{data.comment && <p className="mt-2 text-sm text-brown">{data.comment}</p>}</div>
  async function send() {
    if (!rating || !user) return
    setBusy(true)
    try { await submitFeedback({ order_id: orderId, student_id: user.id, outlet_id: outletId, rating, comment }); toast.success('Thanks for your feedback!'); qc.invalidateQueries({ queryKey: ['feedback', orderId] }) }
    catch { toast.error('Could not submit feedback (you may have already sent it).') } finally { setBusy(false) }
  }
  return (
    <div className="space-y-3 rounded-xl border border-border bg-white p-4">
      <p className="font-display font-semibold">How was your order?</p><Stars value={rating} onChange={setRating} />
      <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={300} rows={2} placeholder="Anything to add? (optional)" aria-label="Comment" className="w-full rounded-lg border border-border p-3 text-sm outline-none focus:border-primary" />
      <Button size="sm" disabled={!rating || busy} onClick={send}>Submit feedback</Button>
    </div>
  )
}
