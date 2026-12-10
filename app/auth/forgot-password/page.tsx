import { Suspense } from 'react'
import { AuthPanel } from '@/components/auth-panel'

export default function ForgotPasswordPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card auth-loading">Loading password recovery…</div></main>}><AuthPanel mode="forgot" /></Suspense>
}
