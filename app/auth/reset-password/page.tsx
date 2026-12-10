import { Suspense } from 'react'
import { AuthPanel } from '@/components/auth-panel'

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card auth-loading">Loading password reset…</div></main>}><AuthPanel mode="reset" /></Suspense>
}
