import { Link } from 'react-router-dom'
import { Clock, MapPin, UtensilsCrossed } from 'lucide-react'
import { FoodImage } from '@/components/common/FoodImage'
import { Button } from '@/components/ui/button'
import { isOutletOpen, type OutletWithStats } from '@/services/outlets'
import { formatTime } from '@/lib/utils'

export function OutletStatus({ outlet }: { outlet: OutletWithStats }) {
  const open = isOutletOpen(outlet)
  const label = outlet.is_temporarily_closed ? 'Temporarily closed' : open ? 'Accepting orders' : 'Closed'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${open ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${open ? 'bg-success' : 'bg-error'}`} />{label}
    </span>
  )
}

export function OutletCard({ outlet }: { outlet: OutletWithStats }) {
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-white shadow-sm transition-shadow hover:shadow-md">
      <FoodImage src={outlet.image_url} alt={outlet.name} className="h-40 w-full" />
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-bold">{outlet.name}</h3>
          <OutletStatus outlet={outlet} />
        </div>
        <ul className="space-y-1 text-sm text-brown">
          <li className="flex items-center gap-2"><MapPin className="h-4 w-4" />{outlet.location}</li>
          <li className="flex items-center gap-2"><Clock className="h-4 w-4" />{formatTime(outlet.opening_time)} – {formatTime(outlet.closing_time)}</li>
          <li className="flex items-center gap-2"><UtensilsCrossed className="h-4 w-4" />{outlet.available_count} available{outlet.avg_prep_minutes != null && ` · ~${outlet.avg_prep_minutes} min prep`}</li>
        </ul>
        <Button asChild className="w-full"><Link to={`/outlets/${outlet.id}`}>Order now</Link></Button>
      </div>
    </article>
  )
}
