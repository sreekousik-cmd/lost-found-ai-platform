import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ItemReportForm } from '@/components/item-report-form'
import { createClient } from '@/lib/supabase/server'

type ReportPageProps = { params: Promise<{ type: string }> }

export const metadata: Metadata = {
  title: 'Report an item | Findly',
  description: 'Create a private lost-item report or share a found item with the Findly community.',
}

export default async function ReportPage({ params }: ReportPageProps) {
  const { type } = await params
  if (type !== 'lost' && type !== 'found') notFound()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/report/${type}`)}`)
  const displayName = typeof user.user_metadata?.display_name === 'string' && user.user_metadata.display_name.trim()
    ? user.user_metadata.display_name.trim()
    : user.email?.split('@')[0] ?? 'Findly member'

  return <ItemReportForm kind={type} displayName={displayName} />
}
