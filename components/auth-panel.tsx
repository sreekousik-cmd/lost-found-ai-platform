'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, ArrowRight, ScanSearch, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset'

function authErrorMessage(error: unknown, mode: AuthMode) {
  const { code, status } = (error ?? {}) as { code?: string; status?: number }
  if (status === 429 || code?.includes('rate_limit')) return 'Too many attempts. Please wait a little and try again.'
  if (code === 'email_not_confirmed') return 'Confirm your email from the link we sent, then sign in.'
  if (code === 'invalid_credentials') return 'Invalid email or password.'
  if (code === 'weak_password') return 'Choose a stronger password and try again.'
  if (code === 'email_address_invalid') return 'Enter a valid email address.'
  if (code === 'email_address_not_authorized') return 'We could not send a confirmation email to that address. Try another address.'
  if (mode === 'forgot') return 'We could not send the reset email right now. Please try again.'
  return 'We could not complete that request. Please try again.'
}

function safeNextPath(value: string | null) {
  if (!value?.startsWith('/')) return '/dashboard'
  const candidate = new URL(value, 'https://findly.invalid')
  return candidate.origin === 'https://findly.invalid'
    ? `${candidate.pathname}${candidate.search}${candidate.hash}`
    : '/dashboard'
}

export function AuthPanel({ mode }: { mode: AuthMode }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  const search = useSearchParams()
  const nextPath = safeNextPath(search.get('next'))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (mode === 'signup' && password !== confirmation) {
      setError('Those passwords do not match.')
      return
    }
    if (mode === 'reset' && password !== confirmation) {
      setError('Those passwords do not match.')
      return
    }

    setBusy(true)
    const supabase = createClient()
    try {
      if (mode === 'signup') {
        const { error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
            data: { display_name: name.trim() },
          },
        })
        if (authError) throw authError
        router.push('/auth/sign-up-success')
      } else if (mode === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) throw authError
        router.replace(nextPath)
        router.refresh()
      } else if (mode === 'forgot') {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent('/auth/reset-password')}`
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
        if (authError) throw authError
        setNotice('If an account exists for that email, a reset link is on its way.')
      } else {
        const { error: authError } = await supabase.auth.updateUser({ password })
        if (authError) throw authError
        setNotice('Your password has been updated. You can sign in with it now.')
        setPassword('')
        setConfirmation('')
      }
    } catch (authError) {
      setError(authErrorMessage(authError, mode))
    } finally {
      setBusy(false)
    }
  }

  async function signInWithGoogle() {
    setError('')
    setBusy(true)
    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
      },
    })
    if (authError) {
      setError(authErrorMessage(authError, 'login'))
      setBusy(false)
    }
  }

  const isLogin = mode === 'login'
  const isSignup = mode === 'signup'
  const isForgot = mode === 'forgot'
  const title = isLogin ? 'Welcome back.' : isSignup ? 'Find your way in.' : isForgot ? 'Reset your password.' : 'Choose a new password.'
  const description = isLogin
    ? 'Sign in to follow your reports and private matches.'
    : isSignup
      ? 'Create an account to start a report and reunite an item.'
      : isForgot
        ? 'We will email you a secure link to reset your password.'
        : 'Your recovery link is verified. Set a new password to continue.'

  return (
    <main className="auth-shell">
      <Link className="auth-back" href="/"><ArrowLeft size={15} /> Back to Findly</Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="brand auth-brand" href="/"><span className="brand-icon"><ScanSearch size={17} /></span><span>findly<span className="brand-dot">.</span></span></Link>
        <div className="auth-intro"><span className="section-kicker">A safer way to reunite</span><h1 id="auth-title">{title}</h1><p>{description}</p></div>
        {!isForgot && !isSignup && mode !== 'reset' && <button className="auth-google" type="button" onClick={signInWithGoogle} disabled={busy}><span className="google-mark" aria-hidden="true">G</span> Continue with Google</button>}
        {!isForgot && !isSignup && mode !== 'reset' && <div className="auth-divider"><span>or use email</span></div>}
        <form className="auth-form" onSubmit={submit}>
          {isSignup && <label>Full name<input autoComplete="name" value={name} onChange={event => setName(event.target.value)} required maxLength={80} placeholder="Your name" /></label>}
          {(isLogin || isSignup || isForgot) && <label>Email address<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} placeholder="you@example.com" /></label>}
          {(isLogin || isSignup || mode === 'reset') && <label>{mode === 'reset' ? 'New password' : 'Password'}<input type="password" autoComplete={isLogin ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} required minLength={mode === 'login' ? 1 : 8} maxLength={128} placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters'} /></label>}
          {(isSignup || mode === 'reset') && <label>Confirm password<input type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={8} maxLength={128} placeholder="Enter it again" /></label>}
          {isLogin && <Link className="auth-forgot" href="/auth/forgot-password">Forgot password?</Link>}
          {error && <p className="auth-message auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-message auth-notice" role="status">{notice}</p>}
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Sign in' : isSignup ? 'Create account' : isForgot ? 'Send reset link' : 'Update password'} <ArrowRight size={16} /></button>
        </form>
        <div className="auth-switch">{isLogin ? <>New to Findly? <Link href="/signup">Create an account</Link></> : isSignup ? <>Already have an account? <Link href="/login">Sign in</Link></> : isForgot ? <>Remembered it? <Link href="/login">Sign in</Link></> : <>Back to <Link href="/login">sign in</Link></>}</div>
        <div className="auth-privacy"><ShieldCheck size={15} /><span>Your contact details and ownership claims stay private.</span></div>
      </section>
    </main>
  )
}
