import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Bell, CirclePlus, ClipboardList, LogOut, ScanSearch, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fdashboard')

  async function signOut() {
    'use server'
    const client = await createClient()
    await client.auth.signOut()
    redirect('/login')
  }

  const displayName = typeof user.user_metadata?.display_name === 'string' && user.user_metadata.display_name.trim()
    ? user.user_metadata.display_name.trim()
    : user.email?.split('@')[0] ?? 'there'

  return <main className="dashboard-shell"><header className="dashboard-header"><div className="site-width dashboard-header-inner"><Link className="brand" href="/"><span className="brand-icon"><ScanSearch size={17} /></span><span>findly<span className="brand-dot">.</span></span></Link><div className="dashboard-user"><span>{displayName}</span><form action={signOut}><button className="dashboard-signout" type="submit"><LogOut size={15} /> Sign out</button></form></div></div></header><div className="site-width dashboard-main"><div className="dashboard-welcome"><div><span className="section-kicker">Your Findly space</span><h1>Good to see you, {displayName}.</h1><p>Keep track of your reports and the details that bring them home.</p></div><Link className="button button-primary" href="/report/lost"><CirclePlus size={16} /> Start a report</Link></div><div className="dashboard-grid"><section className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-icon"><ClipboardList size={18} /></span><h2>My reports</h2></div><span className="dashboard-count">0</span></div><div className="dashboard-empty"><ScanSearch size={23} /><strong>Your reports will show up here.</strong><p>Create a lost or found item report to start receiving updates.</p><Link className="text-link" href="/report/lost">Create a lost item report <ArrowRight size={15} /></Link></div></section><section className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-icon"><Bell size={18} /></span><h2>Recent activity</h2></div></div><div className="dashboard-empty"><ShieldCheck size={23} /><strong>You&apos;re all caught up.</strong><p>Private match alerts and claim updates will appear here.</p></div></section></div><p className="dashboard-privacy"><ShieldCheck size={15} /> Your email is private and never shown on public reports.</p></div></main>
}
