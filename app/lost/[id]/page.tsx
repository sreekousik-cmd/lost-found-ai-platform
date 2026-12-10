import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, LocateFixed, ScanSearch, ShieldCheck } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { createClient } from '@/lib/supabase/server'

type LostItem = { id: string; name: string; category: string; description: string; color: string | null; brand: string | null; last_seen_area: string; lost_at: string; image_url: string | null }

export const metadata: Metadata = { title: 'Lost item | Findly', description: 'View a public lost-item report shared with the Findly community.' }

export default async function LostItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reported?: string; location?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.from('public_lost_items').select('id,name,category,description,color,brand,last_seen_area,lost_at,image_url').eq('id', id).maybeSingle()
  if (error || !data) notFound()
  const item = data as LostItem

  return <main className="found-page"><SiteHeader /><div className="site-width detail-shell"><Link href="/lost" className="report-back"><ArrowLeft size={15} /> Back to lost items</Link>{query.reported === '1' && <p className="report-message report-notice" role="status">Your report is now shared with the community.</p>}{query.location === 'unavailable' && <p className="report-message report-error" role="status">Your report was saved, but the private pin could not be stored. Nearby search and alerts will not include it until you add a location.</p>}<article className="item-detail"><div className="detail-image">{item.image_url ? <img src={item.image_url} alt={item.name} /> : <div className="image-empty"><ScanSearch size={28} /><span>No photo included</span></div>}</div><div className="detail-copy"><span className="found-category detail-category">{item.category}</span><span className="section-kicker">Community lost report</span><h1>{item.name}</h1><p className="detail-description">{item.description}</p><div className="detail-facts">{item.color && <div><span>Color</span><strong>{item.color}</strong></div>}{item.brand && <div><span>Brand</span><strong>{item.brand}</strong></div>}<div><span>Last seen near</span><strong><LocateFixed size={14} /> {item.last_seen_area}</strong></div><div><span>Lost on</span><strong><CalendarDays size={14} /> {new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(item.lost_at))}</strong></div></div><div className="detail-privacy"><ShieldCheck size={17} /><p>Exact coordinates, contact details, and distinctive verification details are not public. If you recognize the item, share only general information in a report.</p></div><Link href="/lost" className="button button-quiet detail-return">Browse other reports</Link></div></article></div></main>
}
