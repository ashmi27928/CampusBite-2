import { useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Image with a graceful fallback so a bad URL never shows a broken-image icon. */
export function FoodImage({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return <div role="img" aria-label={alt} className={cn('grid place-items-center bg-cream text-brown/50', className)}><UtensilsCrossed className="h-8 w-8" /></div>
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cn('object-cover', className)} />
}
