import { Suspense } from 'react'
import { AuthPanel } from '@/components/auth-panel'

export default function LoginPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card auth-loading">Loading sign in…</div></main>}><AuthPanel mode="login" /></Suspense>
}
