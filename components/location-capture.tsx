'use client'

import { useRef, useState } from 'react'
import { LocateFixed, MapPin, RotateCcw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { LeafletMapView } from '@/components/leaflet-map'

export type LocationSelection = {
  latitude: number
  longitude: number
  accuracyM: number | null
  address: string
}

const defaultCenter: [number, number] = [39.5, -98.35]

async function reverseGeocode(latitude: number, longitude: number) {
  const params = new URLSearchParams({ format: 'jsonv2', lat: String(latitude), lon: String(longitude), zoom: '16', addressdetails: '0' })
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
    headers: { 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Address lookup is unavailable. You can still submit the map pin.')
  const result = await response.json() as { display_name?: string }
  return (result.display_name ?? '').slice(0, 300)
}

export function LocationCapture({ value, onChange }: { value: LocationSelection | null; onChange: (value: LocationSelection | null) => void }) {
  const [draftPin, setDraftPin] = useState<[number, number] | null>(value ? [value.latitude, value.longitude] : null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Choose a map pin or detect your location. Nothing is requested until you press a location button.')
  const [error, setError] = useState('')
  const requestId = useRef(0)

  async function savePin(latitude: number, longitude: number, accuracyM: number | null, knownAddress?: string) {
    const currentRequest = ++requestId.current
    setBusy(true)
    setError('')
    let address = knownAddress ?? ''
    if (!address) {
      try {
        address = await reverseGeocode(latitude, longitude)
      } catch (reason) {
        if (reason instanceof Error) setError(reason.message)
      }
    }
    if (currentRequest !== requestId.current) return
    const next = { latitude, longitude, accuracyM, address }
    onChange(next)
    setDraftPin([latitude, longitude])
    setStatus(accuracyM === null ? 'Manual pin selected. The exact pin remains private.' : `Location captured with approximately ${Math.round(accuracyM)} m accuracy. The public map uses an approximate area.`)
    setBusy(false)
  }

  function detectLocation() {
    setError('')
    if (!navigator.geolocation) {
      setError('This browser does not support location detection. Select a pin on the map instead.')
      return
    }
    setStatus('Waiting for your permission and a location fix…')
    navigator.geolocation.getCurrentPosition(
      position => void savePin(position.coords.latitude, position.coords.longitude, position.coords.accuracy),
      positionError => {
        setStatus('Location access was not granted. You can still select a location manually on the map.')
        setError(positionError.code === positionError.PERMISSION_DENIED ? 'Location permission was denied. Manual map selection is available.' : 'We could not detect your position. Choose a pin manually or try again.')
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    )
  }

  async function useLastKnownLocation() {
    setBusy(true)
    setError('')
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Sign in again to use your saved location.')
      const { data, error: queryError } = await supabase.from('report_locations')
        .select('latitude,longitude,accuracy_m,address')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (queryError) throw new Error('Saved location is unavailable. Select a pin manually instead.')
      if (!data) throw new Error('You do not have a saved report location yet. Detect or select one first.')
      await savePin(data.latitude, data.longitude, data.accuracy_m, data.address ?? '')
      setStatus('Your most recently saved report pin is selected. Confirm it before submitting.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your saved location could not be loaded.')
      setBusy(false)
    }
  }

  const center: [number, number] = draftPin ?? (value ? [value.latitude, value.longitude] : defaultCenter)

  return (
    <section className="location-capture" aria-labelledby="location-capture-title">
      <div className="location-capture-heading">
        <div><span className="location-section-kicker">Optional · exact coordinates stay private</span><h3 id="location-capture-title">Pinpoint the report location</h3></div>
        <MapPin size={18} aria-hidden="true" />
      </div>
      <p className="location-capture-copy">We only ask for GPS when you choose. You can move the pin or select a place manually.</p>
      <div className="location-capture-actions">
        <button type="button" className="location-action location-action-primary" onClick={detectLocation} disabled={busy}><LocateFixed size={15} /> Detect my location</button>
        <button type="button" className="location-action" onClick={useLastKnownLocation} disabled={busy}><RotateCcw size={15} /> Use last report pin</button>
      </div>
      <LeafletMapView center={center} selectedPoint={draftPin} onSelect={point => { setDraftPin(point); setStatus('Map pin moved. Select “Use this pin” to confirm it and look up the address.') }} className="location-picker-map" />
      <div className="location-capture-bottom">
        <p className="location-status" role="status">{status}</p>
        {draftPin && <button type="button" className="location-action" onClick={() => void savePin(draftPin[0], draftPin[1], null)} disabled={busy}>Use this pin</button>}
      </div>
      {value && <div className="location-selection-summary"><span className="location-accuracy-dot" /><span>{value.address || 'Address not available'}</span><strong>{value.accuracyM === null ? 'Manual pin' : `±${Math.round(value.accuracyM)} m`}</strong><button type="button" className="location-clear" onClick={() => { requestId.current += 1; onChange(null); setDraftPin(null); setStatus('Location removed. Your report will use only the approximate area you enter above.') }}>Remove pin</button></div>}
      {error && <p className="report-message report-error" role="alert">{error}</p>}
      <p className="location-map-credit">Map data &copy; OpenStreetMap contributors. Reverse geocoding by Nominatim.</p>
      <input type="hidden" name="latitude" value={value?.latitude ?? ''} />
      <input type="hidden" name="longitude" value={value?.longitude ?? ''} />
      <input type="hidden" name="accuracy_m" value={value?.accuracyM ?? ''} />
      <input type="hidden" name="location_address" value={value?.address ?? ''} />
    </section>
  )
}
