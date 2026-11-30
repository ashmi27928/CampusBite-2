import { Link } from 'react-router-dom'
import { CalendarClock, ChefHat, QrCode, Timer, Wallet, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FoodImage } from '@/components/common/FoodImage'
import { OutletGrid } from '@/components/student/OutletGrid'

const HERO = 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200'
const features = [
  { icon: CalendarClock, title: 'Pick your pickup time', text: 'Choose a slot that fits your timetable. Slots fill up, so busy hours stay manageable.' },
  { icon: ChefHat, title: 'Cooked to arrive fresh', text: 'Kitchens start each order based on its prep time, so food is ready when you are, not before.' },
  { icon: QrCode, title: 'Scan and go', text: 'Show your pickup QR at the counter. No queue to order, no waiting to be called.' },
]
const benefits = [
  { icon: Timer, title: 'Less waiting', text: 'Your order is planned before you arrive.' },
  { icon: Wallet, title: 'Pay your way', text: 'Pay online or at pickup.' },
  { icon: Zap, title: 'Live status', text: 'Watch accepted, preparing and ready updates in real time.' },
]

export default function Landing() {
  return (
    <>
      <section className="bg-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">Your Campus Cravings, Without the Queues.</h1>
            <p className="mt-4 max-w-md text-lg text-brown">Order ahead, choose your pickup time, and enjoy freshly prepared food across your campus.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link to="/outlets">Explore Food Outlets</Link></Button>
              <Button asChild size="lg" variant="secondary"><Link to="/how-it-works">How It Works</Link></Button>
            </div>
          </div>
          <FoodImage src={HERO} alt="Freshly prepared campus food" className="aspect-[4/3] w-full rounded-2xl shadow-lg" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="font-display text-2xl font-bold">Built around when you eat</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {features.map(f => (
            <div key={f.title} className="rounded-xl border border-border bg-white p-6">
              <f.icon className="h-6 w-6 text-primary" aria-hidden />
              <h3 className="mt-4 font-display font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-brown">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-display text-2xl font-bold">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-4">
            {['Choose an outlet and add food', 'Pick a pickup date and time', 'Pay online or at pickup', 'Show your QR and collect'].map((s, i) => (
              <li key={s} className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-display font-bold text-white">{i + 1}</span><span className="pt-1 text-sm font-medium">{s}</span></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold">Participating outlets</h2>
          <Link to="/outlets" className="text-sm font-medium text-primary">View all</Link>
        </div>
        <OutletGrid limit={3} />
      </section>

      <section className="bg-cream py-16">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-3">
          {benefits.map(b => (
            <div key={b.title} className="flex gap-4"><b.icon className="mt-1 h-6 w-6 shrink-0 text-primary" aria-hidden /><div><h3 className="font-display font-semibold">{b.title}</h3><p className="text-sm text-brown">{b.text}</p></div></div>
          ))}
        </div>
      </section>
    </>
  )
}
