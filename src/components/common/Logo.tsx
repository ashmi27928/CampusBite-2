import { Link } from 'react-router-dom'
export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-charcoal">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-white">C</span>
      <span>Campus<span className="text-primary">Bite</span></span>
    </Link>
  )
}
