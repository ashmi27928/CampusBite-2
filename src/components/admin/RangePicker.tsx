export const RANGES = [7, 30, 90] as const
export type Range = (typeof RANGES)[number]

export function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <div role="group" aria-label="Date range" className="inline-flex overflow-hidden rounded-lg border border-border text-sm">
      {RANGES.map(r => (
        <button key={r} type="button" aria-pressed={value === r} onClick={() => onChange(r)}
          className={`px-3 py-1.5 ${value === r ? 'bg-brown text-white' : 'bg-white text-brown hover:bg-cream'}`}>{r} days</button>
      ))}
    </div>
  )
}

/** Shown when a query hit its row cap, so the numbers are never silently incomplete. */
export function CapNotice({ shown, cap }: { shown: number; cap: number }) {
  if (shown < cap) return null
  return <p role="alert" className="rounded-lg bg-orange-50 p-3 text-sm text-orange-800">Showing the most recent {cap.toLocaleString()} orders in this range. Totals are incomplete; choose a shorter range.</p>
}
