'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, LoaderCircle, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type ExistingClaim = { id: string; status: string; decision_note: string | null }

export function OwnershipClaimForm({ itemId, userId, isOwner, existingClaim }: { itemId: string; userId: string | null; isOwner: boolean; existingClaim: ExistingClaim | null }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const form = event.currentTarget
    if (!form.reportValidity()) return

    const values = new FormData(form)
    const identifyingAnswers = {
      last_seen_area: String(values.get('last_seen_area') ?? '').trim(),
      approximate_date: String(values.get('approximate_date') ?? '').trim(),
      identifying_detail: String(values.get('identifying_detail') ?? '').trim(),
    }
    if (Object.values(identifyingAnswers).some(value => value.length < 3 || value.length > 500)) {
      setError('Add a little more detail to each answer (up to 500 characters).')
      return
    }

    setBusy(true)
    const supabase = createClient()
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) {
        router.push(`/login?next=${encodeURIComponent(`/found/${itemId}`)}`)
        return
      }

      const { data: existing, error: lookupError } = await supabase
        .from('ownership_claims')
        .select('id,status')
        .eq('found_item_id', itemId)
        .maybeSingle()
      if (lookupError) throw new Error('We could not check for an existing claim. Please try again.')
      if (existing) throw new Error('You have already submitted a claim for this item.')

      const { error: insertError } = await supabase.from('ownership_claims').insert({
        found_item_id: itemId,
        claimant_id: user.id,
        identifying_answers: identifyingAnswers,
      })
      if (insertError) throw new Error('Your claim could not be submitted. Check your answers and try again.')

      setNotice('Claim submitted. The person who found the item can now review your answers.')
      form.reset()
      router.refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function withdraw() {
    if (!existingClaim) return
    setBusy(true)
    setError('')
    setNotice('')
    const supabase = createClient()
    const { error: updateError } = await supabase
      .from('ownership_claims')
      .update({ status: 'withdrawn' })
      .eq('id', existingClaim.id)
      .eq('status', 'pending')
      .select('id')
      .single()
    if (updateError) setError('This claim could not be withdrawn. It may already have been reviewed.')
    else {
      setNotice('Your claim has been withdrawn.')
      router.refresh()
    }
    setBusy(false)
  }

  if (isOwner) return <section className="claim-card" aria-labelledby="claim-title"><div className="claim-card-heading"><ShieldCheck size={19} /><div><span className="section-kicker">For the item owner</span><h2 id="claim-title">Review claims in your dashboard</h2></div></div><p>Ownership requests for your found reports are kept private in your dashboard.</p><Link className="text-link" href="/dashboard">Open my dashboard <ArrowRight size={14} /></Link></section>

  if (!userId) return <section className="claim-card" aria-labelledby="claim-title"><div className="claim-card-heading"><ShieldCheck size={19} /><div><span className="section-kicker">Think it belongs to you?</span><h2 id="claim-title">Submit an ownership claim</h2></div></div><p>Sign in to privately share details that only the owner would know. Your answers are never shown publicly.</p><Link className="button button-primary" href={`/login?next=${encodeURIComponent(`/found/${itemId}`)}`}>Sign in to claim <ArrowRight size={15} /></Link></section>

  if (existingClaim) return <section className="claim-card" aria-labelledby="claim-title"><div className="claim-card-heading"><ShieldCheck size={19} /><div><span className="section-kicker">Your ownership claim</span><h2 id="claim-title">{existingClaim.status === 'pending' ? 'Waiting for review' : `Claim ${existingClaim.status}`}</h2></div></div>{existingClaim.decision_note && <p className="claim-decision-note">{existingClaim.decision_note}</p>}{existingClaim.status === 'pending' && <button className="button button-quiet claim-withdraw" type="button" onClick={withdraw} disabled={busy}>{busy ? 'Updating…' : 'Withdraw claim'}</button>}</section>

  return <section className="claim-card" aria-labelledby="claim-title"><div className="claim-card-heading"><ShieldCheck size={19} /><div><span className="section-kicker">Think it belongs to you?</span><h2 id="claim-title">Submit an ownership claim</h2></div></div><p>Share a few details privately. The person who found it can compare your answers before arranging a safe handoff.</p>{error && <p className="report-message report-error" role="alert">{error}</p>}{notice && <p className="report-message report-notice" role="status">{notice}</p>}<form className="claim-form" onSubmit={submit}><label className="report-field">Where did you last have it? <span>Required · do not include your home address</span><textarea name="last_seen_area" required minLength={3} maxLength={500} rows={2} placeholder="A general area or place" /></label><label className="report-field">When did you last have it? <span>Required · approximate is fine</span><textarea name="approximate_date" required minLength={3} maxLength={500} rows={2} placeholder="A date, day, or time range" /></label><label className="report-field">What private detail confirms it is yours? <span>Required · avoid sharing passwords or sensitive personal data</span><textarea name="identifying_detail" required minLength={3} maxLength={500} rows={3} placeholder="A mark, contents, or another detail not listed in the public report" /></label><p className="claim-privacy"><ShieldCheck size={15} /> Your answers are only visible to you and the person who posted the found item.</p><button className="button button-primary claim-submit" type="submit" disabled={busy}>{busy ? <><LoaderCircle size={16} className="report-spinner" /> Submitting…</> : <>Submit claim <ArrowRight size={15} /></>}</button></form></section>
}
