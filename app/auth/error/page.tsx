import Link from 'next/link'
import { ArrowLeft, ShieldAlert } from 'lucide-react'

export default function AuthErrorPage() {
  return <main className="auth-shell"><Link className="auth-back" href="/"><ArrowLeft size={15} /> Back to Findly</Link><section className="auth-card auth-result"><span className="auth-result-icon"><ShieldAlert size={23} /></span><span className="section-kicker">Sign-in link expired</span><h1>Let&apos;s try that again.</h1><p>That link may have expired or already been used. Request a fresh link and we&apos;ll get you back on track.</p><Link className="button button-primary auth-submit" href="/login">Back to sign in</Link></section></main>
}
