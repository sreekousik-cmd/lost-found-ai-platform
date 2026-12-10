import type { Metadata } from 'next'
import { SiteHeader } from '@/components/site-header'
import { LocationExplorer } from '@/components/location-explorer'

export const metadata: Metadata = {
  title: 'Nearby map | Findly',
  description: 'Search nearby published lost and found reports with private, approximate map locations.',
}

export default function NearbyMapPage() {
  return <main className="found-page"><SiteHeader /><section className="location-explorer-section"><LocationExplorer /></section></main>
}
