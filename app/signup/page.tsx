import { Suspense } from 'react'
import { AuthPanel } from '@/components/auth-panel'

export default function SignupPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card auth-loading">Loading account setup…</div></main>}><AuthPanel mode="signup" /></Suspense>
}
