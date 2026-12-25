'use client'
import { useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { APP_NAME } from '@/lib/brand'
import { button, field } from '@/components/portal/kit'

// A member sets their own password with the one-time code an officer gave them.
export default function ClaimPage() {
  const router = useRouter()
  const [memberId, setMemberId] = useState('')
  const [lastName, setLastName] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== confirm) { setError('The two passwords are not the same.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/portal/claim', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: memberId.trim().toUpperCase(), lastName: lastName.trim(), code: code.trim(), password }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) { setError(data?.error || 'Something went wrong. Please try again.'); setLoading(false); return }
      const signedIn = await signIn('member', { memberId: memberId.trim().toUpperCase(), password, redirect: false })
      if (signedIn?.ok) router.push('/portal/dashboard')
      else router.push('/portal/login')
    } catch {
      setError('Could not reach the server. Check your connection and try again. If the code was already used, ask an officer for a new one.')
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-navy bg-[radial-gradient(120%_80%_at_50%_0%,#2d4475_0%,#1b2a4a_60%,#121d35_100%)]">
      <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <img src="/brand/mc-logo-on-dark.svg" alt="" className="mx-auto mb-5 h-14 w-24 object-contain" />
            <h1 className="text-2xl font-semibold tracking-tight text-white">{APP_NAME}</h1>
            <p className="mt-1 text-sm text-white/80">Activate your member account</p>
          </div>
          <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-2xl shadow-black/20 sm:p-8">
            <p className="text-sm text-gray-700">Use the one-time code an officer gave you. Then choose your own password.</p>
            <div className="space-y-1.5">
              <label htmlFor="memberId" className="block text-sm font-medium text-gray-800">Member ID</label>
              <input id="memberId" type="text" autoComplete="username" value={memberId} onChange={e => setMemberId(e.target.value)} required
                placeholder="e.g. MC-10001" autoCapitalize="characters" spellCheck={false} className={`${field} uppercase placeholder:normal-case`} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="lastName" className="block text-sm font-medium text-gray-800">Last name</label>
              <input id="lastName" type="text" autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} required className={field} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="code" className="block text-sm font-medium text-gray-800">Activation code</label>
              <input id="code" type="text" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} required
                placeholder="XXXX-XXXX" autoCapitalize="characters" spellCheck={false} className={`${field} font-mono uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal`} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-sm font-medium text-gray-800">Choose a password</label>
              <input id="password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} className={field} />
              <p className="text-xs text-gray-600">At least 8 characters.</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="confirm" className="block text-sm font-medium text-gray-800">Type it again</label>
              <input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required className={field} />
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-800 ring-1 ring-inset ring-red-600/15">{error}</p>}
            <button type="submit" disabled={loading} className={`${button.primary} w-full min-h-11`}>
              {loading ? 'Activating…' : <>Activate and sign in <ArrowRight size={16} aria-hidden /></>}
            </button>
            <p className="text-center text-sm text-gray-700">Already activated? <Link href="/portal/login" className="font-medium text-navy underline underline-offset-2">Sign in</Link></p>
          </form>
        </div>
      </main>
    </div>
  )
}
