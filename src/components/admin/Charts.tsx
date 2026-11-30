import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ReactNode } from 'react'
import { EmptyState } from '@/components/common/States'

const BRAND = '#F47B38', GRID = '#E8E0D8'

export function ChartCard({ title, note, empty, children, label }: { title: string; note?: string; empty: boolean; children: ReactNode; label: string }) {
  return (
    <section className="rounded-xl border border-border bg-white p-4">
      <h2 className="font-display font-semibold">{title}</h2>
      {note && <p className="mb-2 text-xs text-brown">{note}</p>}
      {empty ? <div className="mt-3"><EmptyState title="No data yet" hint="This fills in as orders come through." /></div>
        : <div className="mt-3 h-64" role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%">{children as never}</ResponsiveContainer></div>}
    </section>
  )
}

export const LineSeries = ({ data, x, y, name }: { data: object[]; x: string; y: string; name: string }) => (
  <LineChart data={data}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey={x} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} width={32} /><Tooltip />
    <Line type="monotone" dataKey={y} name={name} stroke={BRAND} strokeWidth={2} dot={false} /></LineChart>
)
export const BarSeries = ({ data, x, y, name, horizontal }: { data: object[]; x: string; y: string; name: string; horizontal?: boolean }) => horizontal ? (
  <BarChart data={data} layout="vertical" margin={{ left: 16 }}><CartesianGrid stroke={GRID} horizontal={false} /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey={x} width={110} tick={{ fontSize: 12 }} /><Tooltip />
    <Bar dataKey={y} name={name} fill={BRAND} radius={[0, 4, 4, 0]} /></BarChart>
) : (
  <BarChart data={data}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey={x} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} width={40} /><Tooltip />
    <Bar dataKey={y} name={name} fill={BRAND} radius={[4, 4, 0, 0]} /></BarChart>
)
