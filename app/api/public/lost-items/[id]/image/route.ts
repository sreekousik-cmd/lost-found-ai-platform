import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const imageTypeByExtension: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 })

  const supabaseUrl = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return new Response(null, { status: 503 })

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: item, error: itemError } = await supabase
    .from('lost_items')
    .select('id')
    .eq('id', id)
    .eq('published', true)
    .eq('status', 'open')
    .maybeSingle()
  if (itemError || !item) return new Response(null, { status: 404 })

  const { data: image, error: imageError } = await supabase
    .from('item_images')
    .select('storage_path')
    .eq('lost_item_id', id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (imageError || !image) return new Response(null, { status: 404 })

  const { data: file, error: downloadError } = await supabase.storage
    .from('private-item-images')
    .download(image.storage_path)
  if (downloadError || !file) return new Response(null, { status: 404 })

  const extension = image.storage_path.split('.').pop()?.toLowerCase() ?? ''
  const contentType = imageTypes.has(file.type) ? file.type : imageTypeByExtension[extension]
  if (!contentType || !imageTypes.has(contentType)) return new Response(null, { status: 415 })

  return new NextResponse(file, {
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(file.size),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
