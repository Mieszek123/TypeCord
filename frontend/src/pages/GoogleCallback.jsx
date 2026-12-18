import { useEffect, useRef, useState } from 'react'
import { api, setToken } from '../api.js'

// Google sends the browser here with ?code=...&state=...; we pass them to the backend and get our own JWT back
export default function GoogleCallback({ onDone }) {
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    // the code works only once, and React's dev mode runs effects twice
    if (started.current) return
    started.current = true

    api(`/auth/google/callback${window.location.search}`)
      .then(({ access_token }) => {
        setToken(access_token)
        window.history.replaceState(null, '', '/')
        onDone()
      })
      .catch((err) => setError(err.message))
  }, [onDone])

  if (!error) return <main className="auth"><p>Signing in with Google…</p></main>

  return (
    <main className="auth">
      <p className="error" role="alert">Google sign-in failed: {error}</p>
      <a href="/">Back to login</a>
    </main>
  )
}
