import type { ReactNode } from 'react'
import { Logo } from './Logo'
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
        <Logo />
        <h1 className="mt-6 font-display text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-brown">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <div className="mt-1">{children}</div>
      {error && <span role="alert" className="mt-1 block text-xs text-error">{error}</span>}
    </label>
  )
}
export const inputCls = 'h-11 w-full rounded-lg border border-border bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'
