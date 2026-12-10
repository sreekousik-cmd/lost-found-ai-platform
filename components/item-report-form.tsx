'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, ImagePlus, LoaderCircle, ShieldCheck, UploadCloud } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { LocationCapture, type LocationSelection } from '@/components/location-capture'

const categories = ['Electronics', 'Bags & luggage', 'Clothing', 'Jewelry', 'Keys', 'Documents', 'Pets', 'Sports & outdoors', 'Other']
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const maximumImageBytes = 8 * 1024 * 1024

type ReportKind = 'lost' | 'found'

export function ItemReportForm({ kind, displayName }: { kind: ReportKind; displayName: string }) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [location, setLocation] = useState<LocationSelection | null>(null)
  const isFound = kind === 'found'
  const today = new Date().toISOString().slice(0, 10)

  function chooseFile(next: File | null) {
    setError('')
    if (!next) return
    if (!allowedTypes.has(next.type)) {
      setError('Choose a JPG, PNG, WebP, or AVIF image.')
      return
    }
    if (next.size > maximumImageBytes) {
      setError('Choose an image smaller than 8 MB.')
      return
    }
    setFile(next)
    setPreview(URL.createObjectURL(next))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    const form = event.currentTarget
    if (!form.reportValidity()) return
    const fields = new FormData(form)
    const name = String(fields.get('name') ?? '').trim()
    const description = String(fields.get('description') ?? '').trim()
    const area = String(fields.get('area') ?? '').trim()
    const foundAt = String(fields.get('date') ?? '')
    const latitudeRaw = String(fields.get('latitude') ?? '')
    const longitudeRaw = String(fields.get('longitude') ?? '')
    const hasCoordinates = latitudeRaw !== '' || longitudeRaw !== ''
    const latitude = latitudeRaw === '' ? Number.NaN : Number(latitudeRaw)
    const longitude = longitudeRaw === '' ? Number.NaN : Number(longitudeRaw)
    if (name.length < 2 || name.length > 120 || description.length < 10 || description.length > 2000 || !area || !foundAt) {
      setError('Check the required details and try again.')
      return
    }
    if (hasCoordinates && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      setError('The selected location is incomplete. Choose a pin again or remove it before submitting.')
      return
    }

    setBusy(true)
    const supabase = createClient()
    let storagePath: string | null = null
    const imageBucket = isFound ? 'item-images' : 'private-item-images'
    let locationSaveFailed = false
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) {
        router.push(`/login?next=${encodeURIComponent(`/report/${kind}`)}`)
        return
      }

      if (file) {
        const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
        storagePath = `${user.id}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage.from(imageBucket).upload(storagePath, file, { contentType: file.type, upsert: false })
        if (uploadError) throw new Error('Your image could not be uploaded. Try a different image or submit without one.')
      }

      const item = {
        user_id: user.id,
        published: true,
        name,
        category: String(fields.get('category') ?? 'Other'),
        description,
        color: String(fields.get('color') ?? '').trim() || null,
        brand: String(fields.get('brand') ?? '').trim() || null,
        unique_details: String(fields.get('details') ?? '').trim() || null,
        [isFound ? 'found_area' : 'last_seen_area']: area,
        [isFound ? 'found_at' : 'lost_at']: new Date(`${foundAt}T12:00:00.000Z`).toISOString(),
      }
      const table = isFound ? 'found_items' : 'lost_items'
      const { data: saved, error: saveError } = await supabase.from(table).insert(item).select('id').single()
      if (saveError || !saved) throw new Error('The report could not be saved. Please review the details and try again.')

      if (hasCoordinates) {
        const accuracyRaw = String(fields.get('accuracy_m') ?? '')
        const parsedAccuracy = accuracyRaw === '' ? null : Number(accuracyRaw)
        const address = String(fields.get('location_address') ?? '').trim().slice(0, 300)
        const { error: locationError } = await supabase.from('report_locations').insert({
          lost_item_id: isFound ? null : saved.id,
          found_item_id: isFound ? saved.id : null,
          owner_id: user.id,
          latitude,
          longitude,
          accuracy_m: parsedAccuracy !== null && Number.isFinite(parsedAccuracy) ? parsedAccuracy : null,
          address: address || null,
        })
        if (locationError) locationSaveFailed = true
      }

      if (file && storagePath) {
        const publicUrl = isFound ? supabase.storage.from(imageBucket).getPublicUrl(storagePath).data.publicUrl : null
        const imageRow = { user_id: user.id, [isFound ? 'found_item_id' : 'lost_item_id']: saved.id, storage_path: storagePath, public_url: publicUrl, alt_text: name }
        const { error: imageError } = await supabase.from('item_images').insert(imageRow)
        if (imageError) {
          setMessage('Your report was saved, but its photo could not be attached. You can still find it in your reports.')
          router.refresh()
          return
        }
      }

      const locationStatus = locationSaveFailed ? '&location=unavailable' : ''
      router.push(isFound ? `/found/${saved.id}?reported=1${locationStatus}` : `/lost/${saved.id}?reported=1${locationStatus}`)
      router.refresh()
    } catch (reason) {
      if (storagePath) await supabase.storage.from(imageBucket).remove([storagePath])
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="report-shell">
      <Link className="report-back" href={isFound ? '/found' : '/lost'}><ArrowLeft size={15} /> {isFound ? 'Back to found items' : 'Back to lost items'}</Link>
      <div className="report-layout">
        <aside className="report-aside">
          <span className="section-kicker">{isFound ? 'Give it a way home' : 'Start with what you remember'}</span>
          <h1>{isFound ? 'Found something?' : 'Lost something?'}</h1>
          <p>{isFound ? 'Share the useful details with your community. Your report will appear in the public found-items feed.' : 'Share a few details with your community. Your report will appear in the public lost-items feed.'}</p>
          <div className="report-aside-note"><ShieldCheck size={18} /><span><strong>Your privacy matters.</strong>{isFound ? ' Only an approximate area is shown publicly. Your contact details and exact location stay private.' : ' Your report and approximate area are public. Keep personal and identifying details private.'}</span></div>
          <div className="report-user">Reporting as <strong>{displayName}</strong></div>
        </aside>
        <form className="report-form" onSubmit={submit}>
          <div className="report-form-heading"><span className="section-kicker">Community report</span><h2>{isFound ? 'Tell us what you found' : 'Tell us what went missing'}</h2><p>Fields marked required help people identify the item.</p></div>
          {error && <p className="report-message report-error" role="alert">{error}</p>}
          {message && <p className="report-message report-notice" role="status">{message}</p>}
          <div className="report-fields">
            <label className="report-field report-field-wide">Item name <span>Required</span><input name="name" required minLength={2} maxLength={120} placeholder="e.g. Navy blue headphones" /></label>
            <label className="report-field">Category <span>Required</span><select name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
            <label className="report-field">{isFound ? 'Found date' : 'Date last seen'} <span>Required</span><input name="date" type="date" max={today} defaultValue={today} required /></label>
            <label className="report-field report-field-wide">{isFound ? 'Approximate found area' : 'Approximate last-seen area'} <span>Required · avoid street addresses</span><input name="area" required maxLength={160} placeholder="e.g. North Park, near the library" /></label>
            <div className="report-field-wide"><LocationCapture value={location} onChange={setLocation} /></div>
            <label className="report-field">Color<input name="color" maxLength={80} placeholder="e.g. Navy blue" /></label>
            <label className="report-field">Brand<input name="brand" maxLength={100} placeholder="If known" /></label>
            <label className="report-field report-field-wide">Description <span>Required</span><textarea name="description" required minLength={10} maxLength={2000} rows={4} placeholder="Describe the item and any details that help identify it." /></label>
            <label className="report-field report-field-wide">Distinctive details<input name="details" maxLength={500} placeholder="A sticker, initials, case, or other unique detail" /></label>
            <div className="report-field report-field-wide">
              <span className="report-label">Photo <span>Optional · JPG, PNG, WebP or AVIF · up to 8 MB</span></span>
              <input ref={fileInput} className="report-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={event => chooseFile(event.target.files?.[0] ?? null)} aria-label="Choose an item photo" />
              <button className="report-upload" type="button" onClick={() => fileInput.current?.click()}>{preview ? <img src={preview} alt="Selected item photo preview" /> : <><UploadCloud size={20} /><strong>Add a photo</strong><span>A clear image can help people recognize it.</span><ImagePlus size={16} /></>}</button>
            </div>
          </div>
          <div className="report-form-footer"><p><ShieldCheck size={14} /> Publicly shared: item details, photo, approximate area, and date.</p><button className="button button-primary report-submit" type="submit" disabled={busy}>{busy ? <><LoaderCircle size={16} className="report-spinner" /> Saving report…</> : <>Submit report <ArrowRight size={16} /></>}</button></div>
        </form>
      </div>
    </main>
  )
}
