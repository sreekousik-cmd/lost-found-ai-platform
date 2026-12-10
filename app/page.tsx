import Link from 'next/link'
import { ArrowDown, ArrowRight, ArrowUpRight, AudioLines, Boxes, Fingerprint, LocateFixed, ScanSearch, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/site-header'
import { FindlyAiAssistant } from '@/components/findly-ai-assistant'

type FoundItem = {
  id: string
  name: string
  category: string
  description: string
  found_area: string
  found_at: string
  image_url: string | null
}

const steps = [
  { number: '01', icon: ScanSearch, title: 'Tell us what went missing', copy: 'Add a few details or a photo. Findly understands the things that make your item yours.' },
  { number: '02', icon: Sparkles, title: 'Let intelligence connect the dots', copy: 'We look for meaningful visual, descriptive and location signals across community reports.' },
  { number: '03', icon: Fingerprint, title: 'Verify, then reunite', copy: 'A private claim flow lets the real owner prove their connection before a safe handoff.' },
]

const capabilities = [
  { icon: ScanSearch, label: 'Visual understanding', detail: 'Recognizes distinctive details across photos.' },
  { icon: AudioLines, label: 'Voice-first reporting', detail: 'Describe what happened; we organize the details.' },
  { icon: LocateFixed, label: 'Location intelligence', detail: 'Find nearby reports without exposing exact addresses.' },
  { icon: ShieldCheck, label: 'Privacy by design', detail: 'Claims and contact details stay between the right people.' },
]

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value))
}

export default async function Home() {
  let recentItems: FoundItem[] = []
  try {
    const supabase = await createClient()
    const { data } = await supabase.from('public_found_items').select('id,name,category,description,found_area,found_at,image_url').order('created_at', { ascending: false }).limit(3)
    recentItems = (data ?? []) as FoundItem[]
  } catch {
    recentItems = []
  }

  return (
    <main className="min-h-screen overflow-hidden">
      <SiteHeader />
      <section className="hero-shell relative isolate">
        <div className="hero-image" aria-hidden="true" />
        <div className="hero-grid" aria-hidden="true" />
        <div className="site-width hero-content relative z-10">
          <div className="hero-copy">
            <div className="eyebrow"><span className="status-dot" /> A smarter way back to what matters</div>
            <h1>Lost something?<br /><span>Let AI find it.</span></h1>
            <p className="hero-lede">A little more signal. A lot less searching. Findly connects lost belongings with the people who care about them.</p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/report/lost">Find my lost item <ArrowRight size={17} /></Link>
              <Link className="button button-quiet" href="/report/found">Report a found item <ArrowUpRight size={16} /></Link>
            </div>
            <div className="hero-proof"><div className="avatar-stack" aria-hidden="true"><span>F</span><span>R</span><span>M</span></div><span>Small details make big reunions.</span><span className="proof-divider" /><span className="proof-ai"><Sparkles size={13} /> AI-assisted</span></div>
          </div>
          <div className="hero-scan-card" aria-label="Findly AI is scanning for matching reports">
            <div className="scan-card-top"><span className="scan-label"><span className="status-dot" /> FINDLY / LIVE SEARCH</span><span className="scan-index">01 — 03</span></div>
            <div className="scan-orbit"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-core"><ScanSearch size={31} strokeWidth={1.3} /></div><span className="orbit-ping ping-one" /><span className="orbit-ping ping-two" /></div>
            <div className="scan-card-bottom"><div><span className="scan-caption">SEARCHING SIGNALS</span><strong>Visual · Location · Time</strong></div><span className="scan-bars"><i /><i /><i /><i /><i /><i /><i /><i /></span></div>
          </div>
        </div>
        <a className="hero-scroll" href="#how-it-works"><span>Scroll to explore</span><ArrowDown size={14} /></a>
      </section>

      <section className="signal-strip" aria-label="Platform values"><div className="site-width signal-inner"><div><span className="signal-kicker">Built for the moment</span><strong>When “I lost it” turns into “I found it.”</strong></div><div className="signal-points"><span><Zap size={15} /> Smart matching</span><span><ShieldCheck size={15} /> Private by default</span><span><Boxes size={15} /> Community-powered</span></div></div></section>

      <FindlyAiAssistant />

      <section id="how-it-works" className="section site-width">
        <div className="section-heading"><div><span className="section-kicker">A clearer path home</span><h2>Less searching.<br /><span>More finding.</span></h2></div><p>Lost-and-found, reimagined around the clues that actually matter — and the people behind them.</p></div>
        <div className="steps-grid">{steps.map(({ number, icon: Icon, title, copy }) => <article className="step-card" key={number}><div className="step-top"><span>{number}</span><Icon size={19} /></div><h3>{title}</h3><p>{copy}</p></article>)}</div>
      </section>

      <section className="intelligence-section"><div className="site-width intelligence-layout"><div className="intelligence-copy"><span className="section-kicker">Human clues. Machine speed.</span><h2>Not just another<br /><span>search bar.</span></h2><p>Findly reads the story behind every report — shape, texture, timing and place — to help the right details meet.</p><Link className="text-link" href="/found">Explore found items <ArrowRight size={16} /></Link></div><div className="capability-list">{capabilities.map(({ icon: Icon, label, detail }) => <article className="capability-row" key={label}><span className="capability-icon"><Icon size={18} /></span><div><h3>{label}</h3><p>{detail}</p></div><ArrowUpRight size={15} className="capability-arrow" /></article>)}</div></div></section>

      <section className="section site-width recent-section"><div className="section-heading recent-heading"><div><span className="section-kicker">From the community</span><h2>Recently <span>found.</span></h2></div><div className="flex items-center gap-5"><Link href="/lost" className="text-link">Browse lost items <ArrowRight size={16} /></Link><Link href="/found" className="text-link">Browse found items <ArrowRight size={16} /></Link></div></div>{recentItems.length ? <div className="found-grid">{recentItems.map(item => <Link className="found-card" href={`/found/${item.id}`} key={item.id}><div className="found-image">{item.image_url ? <img src={item.image_url} alt={item.name} /> : <div className="image-empty"><ScanSearch size={24} /><span>Community report</span></div>}<span className="found-category">{item.category}</span></div><div className="found-card-content"><div><h3>{item.name}</h3><p><LocateFixed size={13} /> {item.found_area}</p></div><time>{formatDate(item.found_at)}</time></div></Link>)}</div> : <div className="found-empty"><div className="empty-mark"><ScanSearch size={22} /></div><div><strong>The first reunion starts here.</strong><p>New community reports will appear here as people share what they have found.</p></div><Link href="/report/found" className="text-link">Share a found item <ArrowRight size={15} /></Link></div>}</section>

      <section className="closing-cta"><div className="site-width closing-inner"><div><span className="section-kicker">Every return begins somewhere</span><h2>Be the reason<br />it finds its way home.</h2></div><Link className="button button-primary" href="/report/found">Report something you found <ArrowRight size={17} /></Link></div></section>
      <footer className="site-footer"><div className="site-width footer-inner"><Link className="brand" href="/" aria-label="Findly home"><span className="brand-icon"><ScanSearch size={17} /></span><span>findly<span className="brand-dot">.</span></span></Link><span className="footer-note">A little more signal. A lot less searching.</span><div className="footer-links"><Link href="/found">Found items</Link><Link href="/login">Sign in</Link><a href="mailto:hello@findly.community">Contact</a></div><span className="footer-copy">© {new Date().getFullYear()} Findly</span></div></footer>
    </main>
  )
}
