import { NavLink, Link } from 'react-router-dom'
import { LogOut, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Logo } from '@/components/common/Logo'

export interface NavItem { to: string; label: string; icon: LucideIcon }

/** Shared sidebar + content frame for vendor and admin dashboards (sidebar on desktop, scrolling tabs on mobile). */
export function DashboardShell({ nav, home, subtitle, children }: { nav: NavItem[]; home: string; subtitle?: string; children: ReactNode }) {
  const { signOut, profile } = useAuth()
  const cls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${isActive ? 'bg-primary text-white' : 'text-charcoal hover:bg-cream'}`
  return (
    <div className="min-h-screen bg-bg-light md:flex">
      <aside className="border-b border-border bg-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4"><Logo to={home} /><button className="text-sm text-brown md:hidden" onClick={signOut}>Log out</button></div>
        {subtitle && <p className="hidden px-4 pb-3 text-xs uppercase tracking-wide text-brown md:block">{subtitle}</p>}
        <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {nav.map(n => <NavLink key={n.to} to={n.to} className={cls}><n.icon className="h-4 w-4" />{n.label}</NavLink>)}
        </nav>
        <div className="hidden p-4 text-sm md:absolute md:bottom-0 md:block md:w-60">
          <p className="truncate text-brown">{profile?.full_name}</p>
          <button onClick={signOut} className="mt-1 flex items-center gap-2 text-error"><LogOut className="h-4 w-4" />Log out</button>
          <Link to="/" className="mt-2 block text-xs text-brown">Public site</Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  )
}
