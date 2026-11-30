import { Link, NavLink, Outlet } from 'react-router-dom'
import { Menu, X, ShoppingBag, Bell } from 'lucide-react'
import { useState } from 'react'
import { Logo } from '@/components/common/Logo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useNotificationRealtime, useNotifications } from '@/hooks/useNotifications'
import { homeForRole } from '@/routes/guards'

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/outlets', label: 'Explore outlets' },
  { to: '/how-it-works', label: 'How it works' },
]

export function PublicLayout() {
  const [open, setOpen] = useState(false)
  const { user, role, signOut } = useAuth()
  const { totalItems } = useCart()
  useNotificationRealtime()
  const { unread } = useNotifications()
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-charcoal'}`
  return (
    <div className="flex min-h-screen flex-col bg-bg-light">
      <header className="sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
            {links.map(l => <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>{l.label}</NavLink>)}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                {role === 'student' && (<>
                  <Button asChild variant="ghost" size="sm"><Link to="/student/orders">Orders</Link></Button>
                  <Button asChild variant="ghost" size="sm" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}><Link to="/student/notifications" className="relative"><Bell className="h-4 w-4" />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}</Link></Button>
                  <Button asChild variant="ghost" size="sm"><Link to="/student/cart"><ShoppingBag className="h-4 w-4" />Cart{totalItems > 0 && ` (${totalItems})`}</Link></Button>
                </>)}
                <Button asChild size="sm"><Link to={homeForRole(role)}>Go to dashboard</Link></Button>
                <Button variant="ghost" size="sm" onClick={signOut}>Log out</Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm"><Link to="/login">Log in</Link></Button>
                <Button asChild size="sm"><Link to="/register">Register</Link></Button>
              </>
            )}
          </div>
          <button className="rounded-lg p-2 md:hidden" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <div className="border-t border-border bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-3" onClick={() => setOpen(false)}>
              {links.map(l => <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>{l.label}</NavLink>)}
              {user ? <><Link to={homeForRole(role)} className="text-sm font-medium text-primary">Dashboard</Link>{role === 'student' && <><Link to="/student/orders" className="text-sm font-medium">Orders</Link><Link to="/student/notifications" className="text-sm font-medium">Notifications{unread > 0 && ` (${unread})`}</Link><Link to="/student/profile" className="text-sm font-medium">Profile</Link></>}<button onClick={signOut} className="text-left text-sm font-medium text-error">Log out</button></> : (
                <><Link to="/login" className="text-sm font-medium">Log in</Link><Link to="/register" className="text-sm font-medium text-primary">Register</Link></>
              )}
            </nav>
          </div>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-border bg-charcoal text-white/80">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-3">
          <div><div className="font-display text-lg font-extrabold text-white">CampusBite</div>
            <p className="mt-2 text-sm">Order ahead. Pick up fresh. Skip the queue.</p></div>
          <div className="text-sm"><p className="font-semibold text-white">Explore</p>
            <ul className="mt-2 space-y-1"><li><Link to="/outlets">Outlets</Link></li><li><Link to="/how-it-works">How it works</Link></li></ul></div>
          <div className="text-sm"><p className="font-semibold text-white">Account</p>
            <ul className="mt-2 space-y-1">{user ? <li><Link to={homeForRole(role)}>My dashboard</Link></li> : <><li><Link to="/login">Log in</Link></li><li><Link to="/register">Register</Link></li></>}</ul></div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} CampusBite</div>
      </footer>
    </div>
  )
}
