import { useState } from 'react'
import { api, login, postJson } from '../api.js'

export default function AuthPage({ onLogin }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const isRegister = mode === 'register'

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isRegister) {
        await postJson('/auth/register', { email, password, nickname: nickname || null })
      }
      await login(email, password)
      onLogin()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogle() {
    setError('')
    try {
      // the backend also sets the CSRF cookie that the callback checks later
      const { authorization_url } = await api('/auth/google/authorize')
      window.location.href = authorization_url
    } catch (err) {
      setError(err.message)
    }
  }

  function switchMode() {
    setMode(isRegister ? 'login' : 'register')
    setError('')
  }

  return (
    <main className="auth">
      <h1><span className="mark" aria-hidden="true">T</span>TypeCord</h1>
      <h2>{isRegister ? 'Create an account' : 'Log in'}</h2>

      <form onSubmit={handleSubmit}>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
        </label>
        {isRegister && (
          <label>
            Nickname (3–32 characters, you can set it later)
            <input value={nickname} onChange={(e) => setNickname(e.target.value)} minLength={3} maxLength={32} />
          </label>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        <button type="submit" className="primary" disabled={busy}>
          {isRegister ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <div className="or">or</div>
      <button type="button" className="ghost wide" onClick={handleGoogle}>Continue with Google</button>

      <p>
        {isRegister ? 'Already have an account?' : 'No account yet?'}{' '}
        <button type="button" className="link" onClick={switchMode}>
          {isRegister ? 'Log in' : 'Sign up'}
        </button>
      </p>
    </main>
  )
}
