'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ArrowRight, LoaderCircle, LocateFixed, ScanSearch, Sparkles } from 'lucide-react'

type Match = { id: string; type: 'lost' | 'found'; name: string; category: string; area: string; date: string; imageUrl: string | null }
type AssistantReply = { answer: string; matches: Match[]; aiAvailable?: boolean }

const examples = ['Black backpack near the library', 'Found a silver ring yesterday']

export function FindlyAiAssistant() {
  const [query, setQuery] = useState('')
  const [reply, setReply] = useState<AssistantReply | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setReply(null)
    setBusy(true)
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim() }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Search could not be completed.')
      setReply(data as AssistantReply)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Search could not be completed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="assistant-section" aria-labelledby="assistant-title">
      <div className="site-width assistant-layout">
        <div className="assistant-intro">
          <span className="section-kicker"><Sparkles size={13} /> Findly AI · Search assistant</span>
          <h2 id="assistant-title">Tell us what<br /><span>you remember.</span></h2>
          <p>Describe an item in your own words. Findly AI compares it with published community reports and points you to the closest possibilities.</p>
          <div className="assistant-privacy"><ScanSearch size={16} /><span>Search uses public report details only. A suggestion is a lead, not proof of ownership.</span></div>
        </div>
        <div className="assistant-panel">
          <form className="assistant-form" onSubmit={search}>
            <label htmlFor="assistant-query">What are you looking for?</label>
            <textarea id="assistant-query" value={query} onChange={event => setQuery(event.target.value)} minLength={3} maxLength={500} rows={3} placeholder="Try: a navy backpack with a red keychain, last seen near the student center…" required />
            <div className="assistant-form-footer"><span>{query.length}/500</span><button className="button button-primary" type="submit" disabled={busy || query.trim().length < 3}>{busy ? <><LoaderCircle size={15} className="report-spinner" /> Searching…</> : <>Ask Findly AI <ArrowRight size={15} /></>}</button></div>
          </form>
          {!reply && !error && !busy && <div className="assistant-examples"><span>Try a search</span>{examples.map(example => <button key={example} type="button" onClick={() => setQuery(example)}>{example}</button>)}</div>}
          {busy && <p className="assistant-status" role="status">Checking public lost and found reports…</p>}
          {error && <p className="assistant-error" role="alert">{error}</p>}
          {reply && <div className="assistant-result" aria-live="polite"><p className="assistant-answer">{reply.answer}</p>{reply.aiAvailable === false && <p className="assistant-unavailable" role="status">Findly AI ranking is offline. Add billing to the connected AI Gateway to enable AI-ranked suggestions.</p>}{reply.matches.length > 0 && <div className="assistant-matches"><span className="assistant-match-label">{reply.aiAvailable === false ? 'Exact keyword matches' : 'Possible community reports'}</span>{reply.matches.map(match => <Link className="assistant-match" href={`/${match.type}/${match.id}`} key={match.id}><span className="assistant-match-image">{match.imageUrl ? <img src={match.imageUrl} alt="" /> : <ScanSearch size={18} />}</span><span className="assistant-match-copy"><strong>{match.name}</strong><small>{match.category} · {match.type} report</small><small><LocateFixed size={12} /> {match.area}</small></span><ArrowRight size={15} /></Link>)}</div>}<button className="assistant-reset" type="button" onClick={() => { setReply(null); setQuery('') }}>Ask another question</button></div>}
        </div>
      </div>
    </section>
  )
}
