import { AlertTriangle, Inbox } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-white px-6 py-12 text-center">
      <Inbox className="h-8 w-8 text-brown" aria-hidden />
      <p className="font-display font-semibold">{title}</p>
      {hint && <p className="max-w-sm text-sm text-brown">{hint}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 rounded-xl border border-error/30 bg-white px-6 py-12 text-center">
      <AlertTriangle className="h-8 w-8 text-error" aria-hidden />
      <p className="font-display font-semibold">Something went wrong</p>
      <p className="max-w-sm text-sm text-brown">{message ?? 'We could not load this. Check your connection and try again.'}</p>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  )
}
