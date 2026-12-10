'use client'

import { useEffect, useRef } from 'react'
import type { LatLngExpression, Map as LeafletMap } from 'leaflet'

export type MapPoint = {
  id: string
  kind: 'lost' | 'found'
  name: string
  category: string
  area: string
  lat: number
  lng: number
  distanceKm?: number
  href?: string
}

type LeafletMapViewProps = {
  center: [number, number]
  points?: MapPoint[]
  selectedPoint?: [number, number] | null
  onSelect?: (point: [number, number]) => void
  heatmap?: boolean
  className?: string
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
}

export function LeafletMapView({ center, points = [], selectedPoint, onSelect, heatmap = false, className }: LeafletMapViewProps) {
  const elementRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const pinsRef = useRef<import('leaflet').LayerGroup | null>(null)
  const selectionRef = useRef<import('leaflet').LayerGroup | null>(null)
  const heatRef = useRef<import('leaflet').Layer | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  useEffect(() => {
    let cancelled = false
    let map: LeafletMap | null = null
    void (async () => {
      const L = await import('leaflet')
      if (cancelled || !elementRef.current) return
      await import('leaflet.heat')
      if (cancelled || !elementRef.current) return
      map = L.map(elementRef.current, { zoomControl: true, scrollWheelZoom: false }).setView(center as LatLngExpression, 12)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map)
      pinsRef.current = L.layerGroup().addTo(map)
      selectionRef.current = L.layerGroup().addTo(map)
      map.on('click', event => onSelectRef.current?.([event.latlng.lat, event.latlng.lng]))
      mapRef.current = map
      requestAnimationFrame(() => map?.invalidateSize())
    })()
    return () => {
      cancelled = true
      map?.remove()
      mapRef.current = null
      pinsRef.current = null
      selectionRef.current = null
      heatRef.current = null
    }
  }, [])

  useEffect(() => {
    mapRef.current?.setView(center as LatLngExpression, mapRef.current.getZoom())
  }, [center[0], center[1]])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const map = mapRef.current
      const pins = pinsRef.current
      if (!map || !pins) return
      const L = await import('leaflet')
      await import('leaflet.heat')
      if (cancelled) return
      pins.clearLayers()
      heatRef.current?.removeFrom(map)
      heatRef.current = null
      for (const point of points) {
        const color = point.kind === 'lost' ? 'var(--primary)' : 'var(--accent)'
        const actualColor = getComputedStyle(document.documentElement).getPropertyValue(color.slice(4, -1)).trim() || (point.kind === 'lost' ? '#62deea' : '#a99bff')
        const marker = L.circleMarker([point.lat, point.lng], {
          radius: 8,
          color: actualColor,
          fillColor: actualColor,
          fillOpacity: 0.86,
          weight: 2,
        }).addTo(pins)
        const distance = point.distanceKm === undefined ? '' : `<span>${point.distanceKm} km away · </span>`
        const title = escapeHtml(point.name)
        const area = escapeHtml(point.area)
        const label = point.kind === 'lost' ? 'Lost report' : 'Found report'
        const link = point.href ? `<a href="${escapeHtml(point.href)}">View report</a>` : ''
        marker.bindPopup(`<strong>${title}</strong><br><span>${label} · ${escapeHtml(point.category)}</span><br><span>${distance}${area}</span><br>${link}`)
      }
      if (heatmap && points.length > 0) {
        const heatLayer = L as unknown as { heatLayer: (values: [number, number, number][], options: { radius: number; blur: number; maxZoom: number }) => import('leaflet').Layer }
        heatRef.current = heatLayer.heatLayer(points.map(point => [point.lat, point.lng, 0.7]), { radius: 28, blur: 24, maxZoom: 14 }).addTo(map)
      }
    })()
    return () => { cancelled = true }
  }, [points, heatmap])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const map = mapRef.current
      const layer = selectionRef.current
      if (!map || !layer) return
      const L = await import('leaflet')
      if (cancelled) return
      layer.clearLayers()
      if (selectedPoint) {
        L.circleMarker(selectedPoint, {
          radius: 10,
          color: '#edf4fb',
          fillColor: '#62deea',
          fillOpacity: 0.95,
          weight: 2,
        }).bindTooltip('Selected location').addTo(layer)
      }
    })()
    return () => { cancelled = true }
  }, [selectedPoint?.[0], selectedPoint?.[1]])

  return <div ref={elementRef} className={className ?? 'location-map-canvas'} role="application" aria-label="Interactive OpenStreetMap. Click the map to select a location." />
}
