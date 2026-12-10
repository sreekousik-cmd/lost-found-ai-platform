'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { LocateFixed, MapPin, Search, ShieldCheck, Zap } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { LeafletMapView, type MapPoint } from '@/components/leaflet-map'

type NearbyReport = MapPoint & { distanceKm: number }
type AiResult = { answer: string; matches: Array<{ id: string; type: 'lost' | 'found'; name: string; category: string; area: string; date: string; imageUrl: string | null; distanceKm?: number }>; aiAvailable?: boolean }
const radii = [1, 5, 10, 25] as const
const initialCenter: [number, number] = [39.5, -98.35]

export function LocationExplorer() {
  const [center, setCenter] = useState<[number, number]>(initialCenter)
  const [selectedCenter, setSelectedCenter] = useState<[number, number] | null>(null)
  const [radius, setRadius] = useState<number>(10)
  const [reports, setReports] = useState<NearbyReport[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [heatmap, setHeatmap] = useState(false)
  const [status, setStatus] = useState('Set a search center with GPS or click the map, then search the selected radius.')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiResult, setAiResult] = useState<AiResult | null>(null)
  const [aiError, setAiError] = useState('')

  async function searchAt(point: [number, number] = center, nextRadius = radius) {
    setLoading(true)
    setError('')
    setAiResult(null)
    try {
      const supabase = createClient()
      const { data, error: queryError } = await supabase.rpc('find_nearby_reports', {
        center_lat: point[0],
        center_lng: point[1],
        radius_km: nextRadius,
      })
      if (queryError) throw new Error('Nearby location search is unavailable. Apply the secure location schema migration and try again.')
      const mapped: NearbyReport[] = (data ?? []).map((row: { id: string; kind: 'lost' | 'found'; name: string; category: string; approximate_area: string; approximate_lat: number; approximate_lng: number; distance_km: number }) => ({
        id: row.id,
        kind: row.kind,
        name: row.name,
        category: row.category,
        area: row.approximate_area,
        lat: row.approximate_lat,
        lng: row.approximate_lng,
        distanceKm: row.distance_km,
        href: `/${row.kind}/${row.id}`,
      }))
      setReports(mapped)
      setSearched(true)
      setStatus(mapped.length ? `${mapped.length} published report${mapped.length === 1 ? '' : 's'} found within ${nextRadius} km. Public pins are rounded to an approximate area.` : `No published reports found within ${nextRadius} km. Try a wider radius or move the map pin.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Nearby search could not be completed.')
      setReports([])
    } finally {
      setLoading(false)
    }
  }

  function useMyLocation() {
    setError('')
    if (!navigator.geolocation) {
      setError('This browser does not support location detection. Click the map to set a search center.')
      return
    }
    setStatus('Requesting your location only for this search…')
    navigator.geolocation.getCurrentPosition(position => {
      const next: [number, number] = [position.coords.latitude, position.coords.longitude]
      setCenter(next)
      setSelectedCenter(next)
      setStatus(`Search center set. GPS accuracy is approximately ${Math.round(position.coords.accuracy)} m; the map displays approximate report locations.`)
      void searchAt(next)
    }, errorValue => {
      setStatus('Location was not shared. Click anywhere on the map to select a search center manually.')
      setError(errorValue.code === errorValue.PERMISSION_DENIED ? 'Location permission was denied. Manual map search remains available.' : 'We could not detect your location. Choose a map pin instead.')
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 })
  }

  async function rankWithAi(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (query.trim().length < 3 || !selectedCenter) {
      setAiError(!selectedCenter ? 'Choose a search center before asking Findly AI to rank nearby reports.' : 'Describe the item in at least 3 characters.')
      return
    }
    setAiLoading(true)
    setAiError('')
    setAiResult(null)
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), location: { latitude: selectedCenter[0], longitude: selectedCenter[1], radiusKm: radius } }),
      })
      const body = await response.json() as AiResult & { error?: string }
      if (!response.ok) throw new Error(body.error ?? 'Findly AI could not rank these reports.')
      setAiResult(body)
    } catch (reason) {
      setAiError(reason instanceof Error ? reason.message : 'Findly AI is unavailable. Nearby search still works.')
    } finally {
      setAiLoading(false)
    }
  }

  const mapPoints = useMemo(() => reports.map(report => ({ ...report })), [reports])
  const location = selectedCenter

  return (
    <div className="site-width location-explorer">
      <div className="location-explorer-heading">
        <div><span className="section-kicker">Privacy-first proximity search</span><h1>Nearby, without the guesswork.</h1><p>Search published lost and found reports around a place you choose. Exact report coordinates are never sent to the public map.</p></div>
        <div className="location-privacy-mark"><ShieldCheck size={17} /><span>Approximate public pins</span></div>
      </div>
      <section className="location-map-panel" aria-label="Nearby report map">
        <div className="location-map-toolbar">
          <div className="location-radius-group" role="group" aria-label="Search radius">
            {radii.map(value => <button type="button" key={value} aria-pressed={radius === value} className={radius === value ? 'location-radius is-active' : 'location-radius'} onClick={() => { setRadius(value); if (selectedCenter) void searchAt(selectedCenter, value) }}>{value} km</button>)}
          </div>
          <div className="location-map-actions">
            <button type="button" className="location-action" onClick={useMyLocation}><LocateFixed size={15} /> Use my location</button>
            <button type="button" className={heatmap ? 'location-action is-active' : 'location-action'} aria-pressed={heatmap} onClick={() => setHeatmap(value => !value)}>Heatmap {heatmap ? 'on' : 'off'}</button>
          </div>
        </div>
        <LeafletMapView center={center} points={mapPoints} selectedPoint={location} heatmap={heatmap} onSelect={point => { setCenter(point); setSelectedCenter(point); setStatus('Search pin moved. Press “Search this area” to load reports around it.'); setAiResult(null) }} className="location-explorer-map" />
        <div className="location-map-footer">
          <p className="location-status" role="status">{status}</p>
          <button type="button" className="button button-primary" disabled={!selectedCenter || loading} onClick={() => selectedCenter && void searchAt(selectedCenter)}><Search size={15} /> {loading ? 'Searching…' : 'Search this area'}</button>
        </div>
        {error && <p className="report-message report-error" role="alert">{error}</p>}
        <p className="location-map-credit">Map data &copy; OpenStreetMap contributors. Reports contain approximate map positions only.</p>
      </section>
      <section className="nearby-ai-panel" aria-labelledby="nearby-ai-title">
        <div className="nearby-ai-intro"><span className="nearby-ai-icon"><Zap size={17} /></span><div><span className="section-kicker">AI + distance signals</span><h2 id="nearby-ai-title">Rank likely matches nearby</h2><p>Findly considers item details alongside approximate distance. AI suggestions are candidates, never proof of ownership.</p></div></div>
        <form className="nearby-ai-form" onSubmit={rankWithAi}><label htmlFor="nearby-query">What are you looking for?</label><div className="nearby-ai-input"><input id="nearby-query" value={query} onChange={event => setQuery(event.target.value)} minLength={3} maxLength={500} placeholder="Describe the item, color, brand, or details" /><button type="submit" className="button button-primary" disabled={aiLoading || !selectedCenter}>{aiLoading ? 'Ranking…' : 'Ask Findly AI'}</button></div></form>
        {aiError && <p className="report-message report-error" role="alert">{aiError}</p>}
        {aiResult && <div className="nearby-ai-results" aria-live="polite"><p className="nearby-ai-answer">{aiResult.answer}</p>{aiResult.aiAvailable === false && <p className="nearby-ai-offline">AI ranking is temporarily unavailable; these results use local text and distance signals only.</p>}{aiResult.matches.map(match => <Link key={`${match.type}-${match.id}`} href={`/${match.type}/${match.id}`} className="nearby-match-row"><span className="nearby-match-kind">{match.type}</span><span className="nearby-match-copy"><strong>{match.name}</strong><small>{match.category} · {match.area}</small></span>{typeof match.distanceKm === 'number' && <span className="nearby-match-distance">~{match.distanceKm} km</span>}</Link>)}</div>}
        {searched && reports.length > 0 && <div className="nearby-report-list"><div className="nearby-report-list-heading"><h3>Reports in this radius</h3><span>{reports.length} · closest first</span></div>{reports.slice(0, 8).map(report => <Link key={`${report.kind}-${report.id}`} href={report.href!} className="nearby-match-row"><span className="nearby-match-kind">{report.kind}</span><span className="nearby-match-copy"><strong>{report.name}</strong><small>{report.category} · {report.area}</small></span><span className="nearby-match-distance">~{report.distanceKm} km</span></Link>)}</div>}
        {searched && reports.length === 0 && !error && <div className="nearby-empty"><MapPin size={17} /><span>No reports yet at this search center. Broaden the radius or choose another area.</span></div>}
      </section>
      <p className="location-safety-note"><ShieldCheck size={15} /> Search uses one location fix at a time. Findly does not track you in the background, and exact report pins are visible only to their owners.</p>
    </div>
  )
}
