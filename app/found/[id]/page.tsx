import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, LocateFixed, ScanSearch, ShieldCheck } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { OwnershipClaimForm } from '@/components/ownership-claim-form'
import { createClient } from '@/lib/supabase/server'

type FoundItem = { id: string; name: string; category: string; description: string; color: string | null; brand: string | null; found_area: string; found_at: string; image_url: string | null }

export const metadata: Metadata = { title: 'Found item | Findly', description: 'View a community found-item report on Findly.' }

export default async function FoundItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reported?: string; location?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.from('public_found_items').select('id,name,category,description,color,brand,found_area,found_at,image_url').eq('id', id).maybeSingle()
  if (error || !data) notFound()
  const item = data as FoundItem
  const { data: { user } } = await supabase.auth.getUser()
  let isOwner = false
  let existingClaim: { id: string; status: string; decision_note: string | null } | null = null
  if (user) {
    const [{ data: ownItem }, { data: claim }] = await Promise.all([
      supabase.from('my_found_items').select('id').eq('id', item.id).maybeSingle(),
      supabase.from('ownership_claims').select('id,status,decision_note').eq('found_item_id', item.id).eq('claimant_id', user.id).maybeSingle(),
    ])
    isOwner = Boolean(ownItem)
    existingClaim = claim
  }
  return <main className="found-page"><SiteHeader /><div className="site-width detail-shell"><Link href="/found" className="report-back"><ArrowLeft size={15} /> Back to found items</Link>{query.reported === '1' && <p className="report-message report-notice" role="status">Your report is now shared with the community.</p>}{query.location === 'unavailable' && <p className="report-message report-error" role="status">Your report was saved, but the private pin could not be stored. Nearby search and alerts will not include it until you add a location.</p>}<article className="item-detail"><div className="detail-image">{item.image_url ? <img src={item.image_url} alt={item.name} /> : <div className="image-empty"><ScanSearch size={28} /><span>No photo included</span></div>}</div><div className="detail-copy"><span className="found-category detail-category">{item.category}</span><span className="section-kicker">Community found report</span><h1>{item.name}</h1><p className="detail-description">{item.description}</p><div className="detail-facts">{item.color && <div><span>Color</span><strong>{item.color}</strong></div>}{item.brand && <div><span>Brand</span><strong>{item.brand}</strong></div>}<div><span>Found near</span><strong><LocateFixed size={14} /> {item.found_area}</strong></div><div><span>Found on</span><strong><CalendarDays size={14} /> {new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(item.found_at))}</strong></div></div><div className="detail-privacy"><ShieldCheck size={17} /><p>Exact location and reporter contact information are private. Confirm identifying details before arranging a safe handoff.</p></div><Link href="/found" className="button button-quiet detail-return">Browse other reports</Link></div></article><OwnershipClaimForm itemId={item.id} userId={user?.id ?? null} isOwner={isOwner} existingClaim={existingClaim} /></div></main>
}
