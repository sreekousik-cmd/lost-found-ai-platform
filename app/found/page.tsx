import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, LocateFixed, ScanSearch, Search, ShieldCheck } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { createClient } from '@/lib/supabase/server'

type SearchParams = Promise<{ q?: string; category?: string; area?: string; sort?: string }>
type FoundItem = { id: string; name: string; category: string; description: string; found_area: string; found_at: string; image_url: string | null }

export const metadata: Metadata = {
  title: 'Found items | Findly',
  description: 'Explore found-item reports shared by your community. Exact locations and reporter contact details stay private.',
}

const categories = ['Electronics', 'Bags & luggage', 'Clothing', 'Jewelry', 'Keys', 'Documents', 'Pets', 'Sports & outdoors', 'Other']
const safeTerm = (value: string | undefined) => (value ?? '').replace(/[%,()]/g, ' ').trim().slice(0, 80)

function itemQuery(supabase: Awaited<ReturnType<typeof createClient>>, category: string, area: string, sort: string) {
  let query = supabase.from('public_found_items').select('id,name,category,description,found_area,found_at,image_url')
  if (category && categories.includes(category)) query = query.eq('category', category)
  if (area) query = query.ilike('found_area', `%${area}%`)
  return query.order('found_at', { ascending: sort === 'oldest' }).limit(60)
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(value))
}

export default async function FoundItemsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const q = safeTerm(params.q)
  const area = safeTerm(params.area)
  const category = params.category && categories.includes(params.category) ? params.category : ''
  const sort = params.sort === 'oldest' ? 'oldest' : 'newest'
  const supabase = await createClient()
  let items: FoundItem[] = []
  let loadError = false
  try {
    if (q) {
      const results = await Promise.all(['name', 'description', 'found_area'].map(column => itemQuery(supabase, category, area, sort).ilike(column, `%${q}%`)))
      const unique = new Map<string, FoundItem>()
      for (const result of results) {
        if (result.error) throw result.error
        for (const item of (result.data ?? []) as FoundItem[]) unique.set(item.id, item)
      }
      items = [...unique.values()].sort((a, b) => sort === 'oldest' ? Date.parse(a.found_at) - Date.parse(b.found_at) : Date.parse(b.found_at) - Date.parse(a.found_at)).slice(0, 60)
    } else {
      const { data, error } = await itemQuery(supabase, category, area, sort)
      if (error) throw error
      items = (data ?? []) as FoundItem[]
    }
  } catch {
    loadError = true
  }

  return <main className="found-page"><SiteHeader /><section className="found-hero"><div className="site-width found-hero-inner"><span className="section-kicker"><span className="status-dot" /> Shared by your community</span><h1>Found, and looking<br />for <span>its person.</span></h1><p>Browse community reports and look for something that might be yours. Exact locations and contact details are never public.</p><Link href="/report/found" className="button button-primary">Report a found item <ArrowRight size={16} /></Link></div></section>
    <section className="site-width feed-section"><div className="feed-heading"><div><span className="section-kicker">Community board</span><h2>Found items <span>{items.length ? `· ${items.length}${items.length === 60 ? '+' : ''}` : ''}</span></h2></div><div className="feed-privacy"><ShieldCheck size={16} /> Approximate locations only</div></div>
      <form className="feed-filters" action="/found" method="get"><label className="feed-search"><Search size={17} /><span className="sr-only">Search found items</span><input name="q" defaultValue={q} placeholder="Search items, details, or places" /></label><label className="feed-select-label"><span className="sr-only">Filter by category</span><select name="category" defaultValue={category}><option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label><label className="feed-search feed-area"><LocateFixed size={16} /><span className="sr-only">Filter by area</span><input name="area" defaultValue={area} placeholder="Area" /></label><label className="feed-select-label"><span className="sr-only">Sort reports</span><select name="sort" defaultValue={sort}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label><button type="submit" className="button button-primary feed-search-button">Search</button></form>
      {loadError ? <div className="feed-empty"><ScanSearch size={23} /><strong>We couldn&apos;t load the community feed.</strong><p>Please refresh and try again.</p></div> : items.length ? <div className="found-grid feed-grid">{items.map(item => <Link className="found-card" href={`/found/${item.id}`} key={item.id}><div className="found-image">{item.image_url ? <img src={item.image_url} alt={item.name} /> : <div className="image-empty"><ScanSearch size={24} /><span>Community report</span></div>}<span className="found-category">{item.category}</span></div><div className="found-card-content"><div><h3>{item.name}</h3><p><LocateFixed size={13} /> {item.found_area}</p></div><time dateTime={item.found_at}>{formatDate(item.found_at)}</time></div><p className="feed-card-description">{item.description}</p></Link>)}</div> : <div className="feed-empty"><div className="empty-mark"><ScanSearch size={22} /></div><div><strong>{q || area || category ? 'No reports match those filters.' : 'No found items just yet.'}</strong><p>{q || area || category ? 'Try a broader search or clear one of the filters.' : 'When someone shares a found item, it will appear here.'}</p></div>{q || area || category ? <Link className="text-link" href="/found">Clear filters <ArrowRight size={15} /></Link> : <Link href="/report/found" className="text-link">Share a found item <ArrowRight size={15} /></Link>}</div>}
      <p className="feed-footnote"><ShieldCheck size={14} /> Listings show approximate areas only. Please verify identifying details privately before arranging a return.</p>
    </section></main>
}
