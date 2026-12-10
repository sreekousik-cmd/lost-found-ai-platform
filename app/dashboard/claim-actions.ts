'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function reviewOwnershipClaim(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fdashboard')

  const claimId = String(formData.get('claim_id') ?? '')
  const decision = String(formData.get('decision') ?? '')
  const decisionNote = String(formData.get('decision_note') ?? '').trim()
  if (!/^[0-9a-f-]{36}$/i.test(claimId) || !['accepted', 'rejected'].includes(decision) || decisionNote.length > 500) {
    redirect('/dashboard?claim=error')
  }

  const { error } = await supabase.rpc('review_ownership_claim', {
    p_claim_id: claimId,
    p_decision: decision,
    p_decision_note: decisionNote || null,
  })

  if (error) redirect('/dashboard?claim=error')
  revalidatePath('/dashboard')
  redirect('/dashboard?claim=updated')
}
