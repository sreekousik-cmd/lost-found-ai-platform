import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Bell, CirclePlus, ClipboardList, LogOut, ScanSearch, ShieldCheck } from 'lucide-react'
import { ClaimReviewQueue } from '@/components/claim-review-queue'
import { createClient } from '@/lib/supabase/server'

type Report = { id: string; name: string; category: string; status: string; created_at: string }
type SubmittedClaim = { id: string; found_item_id: string; status: string; decision_note: string | null; created_at: string }
type LocationAlert = { id: string; report_id: string; report_type: 'lost' | 'found'; matched_report_id: string; matched_report_type: 'lost' | 'found'; distance_km: number; created_at: string }

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ claim?: string }> }) {
  const query = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fdashboard')

  async function markLocationAlertRead(formData: FormData) {
    'use server'
    const alertId = String(formData.get('alertId') ?? '')
    if (!/^[0-9a-f-]{36}$/i.test(alertId)) return
    const client = await createClient()
    const { data: { user: currentUser } } = await client.auth.getUser()
    if (!currentUser) redirect('/login?next=%2Fdashboard')
    await client.from('location_match_alerts').update({ read_at: new Date().toISOString() }).eq('id', alertId).eq('recipient_id', currentUser.id)
    redirect('/dashboard')
  }

  async function signOut() {
    'use server'
    const client = await createClient()
    await client.auth.signOut()
    redirect('/login')
  }

  const displayName = typeof user.user_metadata?.display_name === 'string' && user.user_metadata.display_name.trim()
    ? user.user_metadata.display_name.trim()
    : user.email?.split('@')[0] ?? 'there'
  const [lostResult, foundResult, submittedResult, locationAlertResult] = await Promise.all([
    supabase.from('my_lost_items').select('id,name,category,status,created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('my_found_items').select('id,name,category,status,created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('ownership_claims').select('id,found_item_id,status,decision_note,created_at').eq('claimant_id', user.id).order('created_at', { ascending: false }).limit(20),
    supabase.from('location_match_alerts').select('id,report_id,report_type,matched_report_id,matched_report_type,distance_km,created_at').eq('recipient_id', user.id).is('read_at', null).order('created_at', { ascending: false }).limit(10),
  ])

  const foundItems = (foundResult.data ?? []) as Report[]
  const ownItemIds = foundItems.map(item => item.id)
  const [reviewResult, publicItemsResult] = await Promise.all([
    ownItemIds.length
      ? supabase.from('ownership_claims').select('id,found_item_id,identifying_answers,created_at').in('found_item_id', ownItemIds).eq('status', 'pending').order('created_at', { ascending: true }).limit(30)
      : Promise.resolve({ data: [], error: null }),
    submittedResult.data?.length
      ? supabase.from('public_found_items').select('id,name').in('id', submittedResult.data.map((claim: SubmittedClaim) => claim.found_item_id))
      : Promise.resolve({ data: [], error: null }),
  ])

  const reports = [
    ...((lostResult.data ?? []) as Report[]).map(item => ({ ...item, kind: 'Lost' as const, href: `/lost/${item.id}` })),
    ...foundItems.map(item => ({ ...item, kind: 'Found' as const, href: `/found/${item.id}` })),
  ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  const totalReports = (lostResult.data?.length ?? 0) + foundItems.length
  const submittedClaims = (submittedResult.data ?? []) as SubmittedClaim[]
  const locationAlerts = (locationAlertResult.data ?? []) as LocationAlert[]
  const itemNames = new Map((foundItems as Report[]).map(item => [item.id, item.name]))
  const claimantItemNames = new Map((publicItemsResult.data ?? []).map((item: { id: string; name: string }) => [item.id, item.name]))

  return <main className="dashboard-shell"><header className="dashboard-header"><div className="site-width dashboard-header-inner"><Link className="brand" href="/"><span className="brand-icon"><ScanSearch size={17} /></span><span>findly<span className="brand-dot">.</span></span></Link><div className="dashboard-user"><span>{displayName}</span><form action={signOut}><button className="dashboard-signout" type="submit"><LogOut size={15} /> Sign out</button></form></div></div></header><div className="site-width dashboard-main"><div className="dashboard-welcome"><div><span className="section-kicker">Your Findly space</span><h1>Good to see you, {displayName}.</h1><p>Keep track of your reports and the details that bring them home.</p></div><Link className="button button-primary" href="/report/lost"><CirclePlus size={16} /> Start a report</Link></div>{locationAlerts.length > 0 && <section className="location-alert-panel" aria-label="Nearby match notifications"><div className="location-alert-heading"><div><span className="section-kicker">Smart location alerts</span><h2>Possible nearby matches</h2></div><span className="dashboard-count">{locationAlerts.length}</span></div><div className="location-alert-list">{locationAlerts.map(alert => <article className="location-alert-row" key={alert.id}><div><Link href={`/${alert.matched_report_type}/${alert.matched_report_id}`}>A {alert.matched_report_type} report may match</Link><p>Within approximately {alert.distance_km} km</p></div><form action={markLocationAlertRead}><input type="hidden" name="alertId" value={alert.id} /><button type="submit" className="location-clear">Mark read</button></form></article>)}</div></section>}{query.claim === 'updated' && <p className="report-message report-notice" role="status">Your decision has been saved and the claimant has been updated.</p>}{query.claim === 'error' && <p className="report-message report-error" role="alert">That claim could not be reviewed. It may have already been decided, or you may not own the found item.</p>}<div className="dashboard-grid"><section className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-icon"><ClipboardList size={18} /></span><h2>My reports</h2></div><span className="dashboard-count">{totalReports}</span></div>{reports.length ? <div className="dashboard-report-list">{reports.map(report => <Link className="dashboard-report-row" href={report.href} key={`${report.kind}-${report.id}`}><span className="dashboard-report-type">{report.kind}</span><span className="dashboard-report-info"><strong>{report.name}</strong><small>{report.category} · {report.status.replace('_', ' ')}</small></span><ArrowRight size={15} /></Link>)}<div className="dashboard-report-actions"><Link className="text-link" href="/report/lost">Report a lost item <ArrowRight size={14} /></Link><Link className="text-link" href="/report/found">Report a found item <ArrowRight size={14} /></Link></div></div> : <div className="dashboard-empty"><ScanSearch size={23} /><strong>Your reports will show up here.</strong><p>Create a lost or found item report to start receiving updates.</p><div className="dashboard-report-actions"><Link className="text-link" href="/report/lost">Report a lost item <ArrowRight size={15} /></Link><Link className="text-link" href="/report/found">Report a found item <ArrowRight size={15} /></Link></div></div>}</section><section className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-icon"><Bell size={18} /></span><h2>Recent activity</h2></div></div><div className="dashboard-empty"><ShieldCheck size={23} /><strong>You&apos;re all caught up.</strong><p>Private match alerts and claim updates will appear here.</p></div></section><ClaimReviewQueue claims={(reviewResult.data ?? []) as { id: string; found_item_id: string; identifying_answers: Record<string, unknown>; created_at: string }[]} itemNames={itemNames} />{submittedClaims.length > 0 && <section className="dashboard-panel" aria-labelledby="my-claims-heading"><div className="dashboard-panel-heading"><div><span className="dashboard-icon"><ShieldCheck size={18} /></span><h2 id="my-claims-heading">My ownership claims</h2></div><span className="dashboard-count">{submittedClaims.length}</span></div><div className="dashboard-report-list">{submittedClaims.map(claim => <div className="dashboard-report-row claim-own-row" key={claim.id}><span className={`claim-status claim-status-${claim.status}`}>{claim.status.replace('_', ' ')}</span><span className="dashboard-report-info"><strong>{claimantItemNames.get(claim.found_item_id) ?? 'Found item report'}</strong><small>Submitted {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(claim.created_at))}{claim.decision_note ? ` · ${claim.decision_note}` : ''}</small></span>{claim.status === 'pending' && <Link href={`/found/${claim.found_item_id}`} className="text-link">View</Link>}</div>)}</div></section>}</div><p className="dashboard-privacy"><ShieldCheck size={15} /> Your email is private and never shown on public reports.</p></div></main>
}
