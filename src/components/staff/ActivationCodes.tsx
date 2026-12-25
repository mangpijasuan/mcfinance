'use client'

import { useEffect, useState } from 'react'
import { Button, Card, Input, PageHeader } from '@/components/ui'

type Shown = { codes: { memberId: string; name: string; code: string; expiresAt: string }[]; skipped: { memberId: string; reason: string }[] }

export default function ActivationCodes() {
  const [unclaimed, setUnclaimed] = useState<number | null>(null)
  const [memberId, setMemberId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [shown, setShown] = useState<Shown | null>(null)

  async function load() {
    try {
      const res = await fetch('/api/members/activation-codes')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not load.')
      setUnclaimed(data.unclaimed)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load.') }
  }
  useEffect(() => { load() }, [])

  async function downloadSheet() {
    setBusy(true); setError(''); setNotice(''); setShown(null)
    try {
      const res = await fetch('/api/members/activation-codes?format=pdf', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ all: true }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not create the sheet.')
      const issued = res.headers.get('X-Codes-Issued')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = 'MC-Finance-activation-codes.pdf'; a.click()
      URL.revokeObjectURL(url)
      setNotice(`${issued} codes created. Print the PDF, cut the slips and hand each member their own. Earlier unused codes no longer work.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the sheet. Check whether it was made before trying again.')
    } finally { setBusy(false) }
  }

  async function oneMember(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice(''); setShown(null)
    try {
      const res = await fetch('/api/members/activation-codes?format=json', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ memberIds: [memberId.trim()] }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not create the code.')
      setShown(data)
      setMemberId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the code.')
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <PageHeader title="Activation codes" sub="Members set their own password with a one-time code. You never see or choose it." />
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      <Card className="p-4">
        <h2 className="font-semibold">Everyone who cannot sign in yet</h2>
        <p className="mt-1 text-sm text-gray-600">
          {unclaimed === null ? 'Counting…' : <><strong>{unclaimed}</strong> active members have no portal access.</>} One click makes a printable sheet of cut-out slips, one per member, each with their own code (valid 14 days, used once).
        </p>
        <div className="mt-3">
          <Button onClick={downloadSheet} disabled={busy || !unclaimed}>{busy ? 'Working…' : 'Download the sheet (PDF)'}</Button>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="font-semibold">One member: new or lost code</h2>
        <p className="mt-1 text-sm text-gray-600">For a member who lost their password or their slip. The new code replaces any earlier one. Read it to them or show it on screen.</p>
        <form onSubmit={oneMember} className="mt-3 flex flex-wrap items-end gap-3">
          <Input label="Member ID" required value={memberId} onChange={e => setMemberId(e.target.value)} placeholder="MC-10001" />
          <Button type="submit" disabled={busy}>Create code</Button>
        </form>
        {shown && (
          <div className="mt-4 space-y-2" aria-live="polite">
            {shown.codes.map(c => (
              <div key={c.memberId} className="rounded-lg bg-slate-50 p-3 ring-1 ring-inset ring-gray-900/5">
                <p className="text-sm">{c.name} · {c.memberId}</p>
                <p className="font-mono text-2xl font-bold tracking-widest text-navy">{c.code}</p>
                <p className="text-xs text-gray-600">Valid until {new Date(c.expiresAt).toLocaleDateString('en-US')}. This is the only time it is shown.</p>
              </div>
            ))}
            {shown.skipped.map(s => <p key={s.memberId} className="text-sm text-amber-800">{s.memberId}: {s.reason}.</p>)}
          </div>
        )}
      </Card>
    </div>
  )
}
