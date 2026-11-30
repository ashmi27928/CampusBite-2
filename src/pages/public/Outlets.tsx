import { OutletGrid } from '@/components/student/OutletGrid'
export default function Outlets() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">Campus food outlets</h1>
      <p className="mt-1 mb-8 text-brown">Pick an outlet, build your order and choose when to collect it.</p>
      <OutletGrid />
    </div>
  )
}
