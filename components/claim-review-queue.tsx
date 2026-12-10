import { Check, CircleX, ShieldCheck } from 'lucide-react'
import { reviewOwnershipClaim } from '@/app/dashboard/claim-actions'

type ReviewClaim = {
  id: string
  found_item_id: string
  identifying_answers: Record<string, unknown>
  created_at: string
}

export function ClaimReviewQueue({ claims, itemNames }: { claims: ReviewClaim[]; itemNames: Map<string, string> }) {
  return <section className="dashboard-panel claim-queue" aria-labelledby="claims-to-review-heading"><div className="dashboard-panel-heading"><div><span className="dashboard-icon"><ShieldCheck size={18} /></span><h2 id="claims-to-review-heading">Claims to review</h2></div><span className="dashboard-count">{claims.length}</span></div>{claims.length ? <div className="claim-review-list">{claims.map(claim => <article className="claim-review-card" key={claim.id}><div className="claim-review-top"><div><span className="section-kicker">Ownership request</span><h3>{itemNames.get(claim.found_item_id) ?? 'Your found item'}</h3></div><time dateTime={claim.created_at}>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(claim.created_at))}</time></div><dl className="claim-answers">{[['Where last seen', 'last_seen_area'], ['Approximate date', 'approximate_date'], ['Identifying detail', 'identifying_detail']].map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{typeof claim.identifying_answers?.[key] === 'string' ? claim.identifying_answers[key] as string : 'Not provided'}</dd></div>)}</dl><p className="claim-review-guidance">Compare the private answers with what you know about the item. Accepting marks it returned and closes any other pending claims.</p><form className="claim-decision-form" action={reviewOwnershipClaim}><input type="hidden" name="claim_id" value={claim.id} /><label className="report-field">Optional note to the claimant<textarea name="decision_note" maxLength={500} rows={2} placeholder="Share a brief next step or explanation" /></label><div className="claim-decision-buttons"><button className="button button-primary" type="submit" name="decision" value="accepted"><Check size={15} /> Accept claim</button><button className="button button-quiet" type="submit" name="decision" value="rejected"><CircleX size={15} /> Decline</button></div></form></article>)}</div> : <div className="dashboard-empty"><ShieldCheck size={23} /><strong>No ownership claims need review.</strong><p>New requests for your found reports will appear here.</p></div>}</section>
}
