import { Link, useLocation } from 'react-router-dom'
import { EmptyState } from '@/components/common/States'

export default function NotFound() {
  const { pathname } = useLocation()
  return (
    <div className="mx-auto max-w-xl p-6">
      <EmptyState
        title="Page not found"
        hint={`We couldn't find ${pathname}. It may have moved or never existed.`}
        action={<Link to="/" className="text-sm font-semibold text-primary underline">Back to home</Link>}
      />
    </div>
  )
}
