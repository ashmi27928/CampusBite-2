import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ScanLine } from 'lucide-react'
import toast from 'react-hot-toast'
import { verifyPickup } from '@/services/orders'
import { Button } from '@/components/ui/button'

declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> } } }

/** Vendor verifies a student's QR. All checks (hash, outlet, status, grace, single-use) run on the server. */
export function VerifyPickup({ outletId }: { outletId: string }) {
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [scanning, setScanning] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const qc = useQueryClient()

  async function verify(t: string) {
    if (!t.trim() || busy) return
    setBusy(true)
    try {
      const r = await verifyPickup(outletId, t.trim()) as { order: { order_number: string; payment_status: string; payment_method: string } }
      const due = r.order.payment_method === 'PAY_AT_PICKUP' ? ' · cash/UPI collected at counter' : ''
      setResult({ ok: true, text: `Collected: ${r.order.order_number}${due}` }); setToken('')
      qc.invalidateQueries({ queryKey: ['vendor-orders', outletId] })
    } catch (e) { setResult({ ok: false, text: (e as { message?: string }).message ?? 'Verification failed' }) }
    finally { setBusy(false) }
  }

  async function scan() {
    if (!window.BarcodeDetector) return toast('Camera scanning is not supported in this browser. Type the code instead.', { icon: 'ℹ️' })
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      setScanning(true)
      const el = video.current!; el.srcObject = stream; await el.play()
      const det = new window.BarcodeDetector({ formats: ['qr_code'] })
      const stop = () => { stream.getTracks().forEach(t => t.stop()); setScanning(false) }
      const loop = async () => {
        if (!el.srcObject) return
        const codes = await det.detect(el).catch(() => [])
        if (codes[0]) { stop(); verify(codes[0].rawValue) } else requestAnimationFrame(loop)
      }
      loop()
    } catch { toast.error('Could not open the camera.'); setScanning(false) }
  }

  return (
    <section aria-labelledby="vp" className="rounded-xl border border-border bg-white p-4">
      <h2 id="vp" className="font-display font-semibold">Verify pickup</h2>
      <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); verify(token) }}>
        <input value={token} onChange={e => setToken(e.target.value)} placeholder="Scan or paste pickup code" aria-label="Pickup code" autoComplete="off" className="h-10 min-w-0 flex-1 rounded-lg border border-border px-3 text-sm outline-none focus:border-primary" />
        <Button type="submit" size="sm" disabled={busy || !token.trim()}>Verify</Button>
        <Button type="button" size="sm" variant="secondary" onClick={scan} aria-label="Scan with camera"><ScanLine className="h-4 w-4" /></Button>
      </form>
      <video ref={video} muted playsInline className={scanning ? 'mt-3 w-full rounded-lg' : 'hidden'} />
      {result && <p role="status" className={`mt-3 rounded-lg p-3 text-sm font-medium ${result.ok ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>{result.text}</p>}
    </section>
  )
}
