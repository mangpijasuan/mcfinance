import { redirect } from 'next/navigation'
import { can, getPrincipal } from '@/modules/auth'
import ActivationCodes from '@/components/staff/ActivationCodes'

// Give members a one-time code to set their own portal password.
export default async function ActivationPage() {
  const principal = await getPrincipal()
  if (!can(principal, 'members.portal_access')) redirect('/start')
  return <ActivationCodes />
}
