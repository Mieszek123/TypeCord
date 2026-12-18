import { useState } from 'react'
import { getToken } from './api.js'
import AuthPage from './pages/AuthPage.jsx'
import GoogleCallback from './pages/GoogleCallback.jsx'
import Home from './pages/Home.jsx'

export default function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(getToken()))

  // shortcut: one path check instead of a router library; add react-router once there are more pages
  if (window.location.pathname === '/google-callback') {
    return <GoogleCallback onDone={() => setLoggedIn(true)} />
  }
  if (!loggedIn) return <AuthPage onLogin={() => setLoggedIn(true)} />
  return <Home onLogout={() => setLoggedIn(false)} />
}
