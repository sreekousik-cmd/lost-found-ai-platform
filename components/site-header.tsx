'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Menu, ScanSearch, X } from 'lucide-react'

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header className="site-header">
      <div className="site-width header-inner">
        <Link className="brand" href="/" aria-label="Findly home"><span className="brand-icon"><ScanSearch size={17} /></span><span>findly<span className="brand-dot">.</span></span></Link>
        <nav className="desktop-nav" aria-label="Main navigation"><Link href="/lost">Lost items</Link><Link href="/found">Found items</Link><Link href="/map">Nearby map</Link><a href="/#how-it-works">How it works</a><Link href="/report/lost">Report lost</Link><Link href="/dashboard">My reports</Link></nav>
        <div className="header-actions"><Link className="header-login" href="/login">Log in</Link><Link className="header-cta" href="/signup">Get started <span>↗</span></Link></div>
        <button className="mobile-menu-button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {open && <nav className="mobile-nav" aria-label="Mobile navigation"><Link href="/lost" onClick={() => setOpen(false)}>Browse lost items</Link><Link href="/found" onClick={() => setOpen(false)}>Browse found items</Link><Link href="/map" onClick={() => setOpen(false)}>Nearby map</Link><a href="/#how-it-works" onClick={() => setOpen(false)}>How it works</a><Link href="/dashboard" onClick={() => setOpen(false)}>My reports</Link><Link href="/login" onClick={() => setOpen(false)}>Log in</Link><Link href="/report/lost" onClick={() => setOpen(false)}>Report a lost item</Link><Link href="/report/found" onClick={() => setOpen(false)}>Report a found item</Link></nav>}
    </header>
  )
}
