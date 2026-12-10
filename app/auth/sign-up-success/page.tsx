import Link from 'next/link'
import { ArrowLeft, MailCheck } from 'lucide-react'

export default function SignupSuccessPage() {
  return <main className="auth-shell"><Link className="auth-back" href="/"><ArrowLeft size={15} /> Back to Findly</Link><section className="auth-card auth-result"><Link className="brand auth-brand" href="/"><span className="brand-icon"><MailCheck size={17} /></span><span>findly<span className="brand-dot">.</span></span></Link><span className="section-kicker">One last step</span><h1>Check your inbox.</h1><p>We sent a confirmation link to your email. Open it to activate your account and start using Findly.</p><Link className="button button-primary auth-submit" href="/login">Return to sign in</Link><p className="auth-footnote">If it does not arrive, check your spam folder or try signing up again.</p></section></main>
}
