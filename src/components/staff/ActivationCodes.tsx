'use client'

import { useEffect, useState } from 'react'
import { Button, Card, Input, PageHeader } from '@/components/ui'
import { parseMemberIds } from '@/lib/memberIdList'

type Shown = { codes: { memberId: string; name: string; code: string; expiresAt: string }[]; skipped: { memberId: string; reason: string }[] }

export default function ActivationCodes() {
  const [unclaimed, setUnclaimed] = useState<number | null>(null)
  const [memberId, setMemberId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [shown, setShown] = useState<Shown | null>(null)
  const [list, setList] = useState('')
  const [batchSkipped, setBatchSkipped] = useState<{ memberId: string; reason: string }[]>([])
  const listed = parseMemberIds(list)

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

  async function batchSheet(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice(''); setShown(null); setBatchSkipped([])
    try {
      const res = await fetch('/api/members/activation-codes?format=pdf', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ memberIds: listed, unclaimedOnly: true }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not create the sheet.')
      const issued = res.headers.get('X-Codes-Issued')
      const skipped = JSON.parse(decodeURIComponent(res.headers.get('X-Codes-Skipped-List') || '%5B%5D'))
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = 'MC-Finance-activation-codes.pdf'; a.click()
      URL.revokeObjectURL(url)
      setBatchSkipped(skipped)
      setNotice(`${issued} of ${listed.length} codes created. Print the PDF, cut the slips and hand each member their own. Pressing the button again replaces these codes.`)
      load()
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
        <h2 className="font-semibold">A batch: paste a list of Member IDs</h2>
        <p className="mt-1 text-sm text-gray-600">For inviting a few at a time (for example 15 to 20 a week). Members who can already sign in are left out. Pressing the button again replaces the codes of the same people.</p>
        <form onSubmit={batchSheet} className="mt-3 space-y-3">
          <label htmlFor="batch-ids" className="block text-sm font-medium text-gray-800">Member IDs (one per line, or separated by commas or spaces)</label>
          <textarea id="batch-ids" rows={5} value={list} onChange={e => setList(e.target.value)} placeholder={'MC-10001\nMC-10002\nMC-10003'}
            className="block w-full rounded-md border border-gray-300 bg-white p-2 font-mono text-sm" />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy || listed.length === 0 || listed.length > 500}>{busy ? 'Working…' : `Download the sheet for ${listed.length} ${listed.length === 1 ? 'member' : 'members'}`}</Button>
            {listed.length > 500 && <span className="text-sm text-red-700">At most 500 at a time.</span>}
          </div>
        </form>
        {batchSkipped.length > 0 && (
          <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">
            <p className="font-medium">Left out:</p>
            <ul className="list-disc pl-5">{batchSkipped.map(s => <li key={s.memberId}>{s.memberId}: {s.reason}</li>)}</ul>
          </div>
        )}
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
