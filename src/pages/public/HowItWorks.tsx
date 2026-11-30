import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
const steps = [
  ['Browse outlets', 'See which outlets are open and what is available right now.'],
  ['Build your order', 'Add items from one outlet. Prep time is shown on every dish.'],
  ['Pick a slot', 'Only valid future slots within opening hours are shown, with how full each one is.'],
  ['Pay', 'Pay online (verified on the server) or at pickup.'],
  ['Track', 'Follow Placed, Accepted, Preparing and Ready live.'],
  ['Collect', 'Show your QR code. The outlet verifies it and hands over your food.'],
]
export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">How CampusBite works</h1>
      <ol className="mt-8 space-y-5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4 rounded-xl border border-border bg-white p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary font-display font-bold text-white">{i + 1}</span>
            <div><h2 className="font-display font-semibold">{t}</h2><p className="text-sm text-brown">{d}</p></div>
          </li>
        ))}
      </ol>
      <Button asChild size="lg" className="mt-8"><Link to="/outlets">Explore Food Outlets</Link></Button>
    </div>
  )
}
