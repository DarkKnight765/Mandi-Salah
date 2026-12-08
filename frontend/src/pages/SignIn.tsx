import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import GoogleButton from '../components/GoogleButton'
import { Loading } from '../components/ui'
import { copy } from '../copy/home'
import { copy as accountCopy } from '../copy/my'
import { accountConfig } from '../lib/api'
import { useUi } from '../lib/i18n'
import { getAccount, signIn } from '../lib/mine'

export default function SignIn() {
  const { lang } = useUi()
  const c = copy[lang]
  const messages = accountCopy[lang]
  const [cfg, setCfg] = useState<Awaited<ReturnType<typeof accountConfig>> | null>(null)
  const [configError, setConfigError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [auth, setAuth] = useState<'idle' | 'pending' | 'failed'>('idle')
  const token = getAccount()?.token

  useEffect(() => {
    if (token) return
    let live = true
    accountConfig().then((result) => { if (live) setCfg(result) })
      .catch(() => { if (live) setConfigError(true) })
    return () => { live = false }
  }, [token, attempt])

  if (token) return <Navigate to="/my" replace />
  const onToken = async (credential: string) => {
    setAuth('pending')
    try {
      await signIn(credential)
      setAuth(getAccount() ? 'idle' : 'failed')
    } catch {
      setAuth('failed')
    }
  }

  return (
    <main className="welcome-page account-entry">
      <section className="landing-hero" aria-labelledby="account-title">
        <picture aria-hidden="true">
          <source media="(max-width: 640px)" srcSet="/mandi-road-small.webp" />
          <img src="/mandi-road.webp" alt="" fetchPriority="high" />
        </picture>
        <div className="landing-hero-content">
          <div className="account-entry-card surface">
            <h1 id="account-title">{c.accountTitle}</h1>
            <p className="my-3 text-muted">{c.accountLead}</p>
            {configError ? <>
              <p role="alert">{messages.failed}</p>
              <button type="button" className="btn btn-line mt-3" onClick={() => { setConfigError(false); setAttempt(attempt + 1) }}>
                {c.retry}
              </button>
            </> : !cfg || auth === 'pending' ? (
              <Loading>{auth === 'pending' ? c.signingIn : c.loading}</Loading>
            ) : cfg.enabled ? <>
              <GoogleButton clientId={cfg.client_id} lang={lang} onToken={onToken} failedText={messages.gsiFailed} />
              {auth === 'failed' && <p role="alert" className="mt-2">{messages.signInFailed}</p>}
            </> : <p role="status">{c.unavailable}</p>}
            <Link to="/ask" className="btn btn-line mt-5">{c.guest}</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
