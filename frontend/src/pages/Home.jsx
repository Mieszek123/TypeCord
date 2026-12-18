import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { api, clearToken, getToken, postJson } from '../api.js'
import Avatar from '../components/Avatar.jsx'
import Chat from '../components/Chat.jsx'
import FriendsPage, { PeopleIcon } from '../components/FriendsPage.jsx'
import Sidebar from '../components/Sidebar.jsx'
import Tabs from '../components/Tabs.jsx'
import { displayName } from '../format.js'

const TABS_KEY = 'tabs'
const FRIENDS_TAB = 'friends' // the one tab that is not a conversation

function savedTabs() {
  try {
    return JSON.parse(localStorage.getItem(TABS_KEY)) ?? { open: [], active: null }
  } catch {
    return { open: [], active: null }
  }
}

// move a conversation to the top with its newest message
function bump(conversations, id, message, addUnread) {
  const conversation = conversations.find((c) => c.id === id)
  if (!conversation) return conversations
  // a reply over the socket can arrive before our own POST returns: never go back to an older message
  if (conversation.last_message?.id > message.id) message = conversation.last_message
  const updated = { ...conversation, last_message: message, unread: conversation.unread + addUnread }
  return [updated, ...conversations.filter((c) => c.id !== id)]
}

const markRead = (id) => api(`/conversations/${id}/read`, { method: 'POST' }).catch(() => {})

export default function Home({ onLogout }) {
  const [me, setMe] = useState(null)
  const [conversations, setConversations] = useState(null) // null until loaded
  const [friends, setFriends] = useState([])
  const [requests, setRequests] = useState([])
  const [messages, setMessages] = useState({}) // conversation id -> list, filled when a tab is opened
  const [open, setOpen] = useState(() => savedTabs().open)
  const [active, setActive] = useState(() => savedTabs().active)
  const [unreadAtOpen, setUnreadAtOpen] = useState({}) // conversation id -> unread count when opened, for the "New messages" line
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')

  const logout = useCallback(() => {
    clearToken()
    localStorage.removeItem(TABS_KEY)
    onLogout()
  }, [onLogout])

  const loadConversations = useCallback(
    () => api('/conversations').then(setConversations).catch((err) => setError(err.message)),
    [],
  )
  const loadFriends = useCallback(
    () => Promise.all([api('/friends').then(setFriends), api('/friends/requests').then(setRequests)])
      .catch((err) => setError(err.message)),
    [],
  )

  useEffect(() => {
    api('/users/me')
      .then(setMe)
      .catch((err) => (err.status === 401 ? logout() : setError(err.message))) // 401 = expired or bad token
    loadConversations()
    loadFriends()
  }, [logout, loadConversations, loadFriends])

  useEffect(() => {
    localStorage.setItem(TABS_KEY, JSON.stringify({ open, active }))
  }, [open, active])

  function addMessage(message) {
    setMessages((all) => {
      const list = all[message.conversation_id]
      // not loaded yet: the fetch will bring it; already there: our own POST added it first
      if (!list || list.some((m) => m.id === message.id)) return all
      return { ...all, [message.conversation_id]: [...list, message] }
    })
  }

  const handleEvent = useEffectEvent((event) => {
    if (event.type === 'presence') {
      // presence from someone not on the list = they just accepted our invite
      if (!friends.some((f) => f.id === event.user_id)) loadFriends()
      setFriends((list) => list.map((f) => (f.id === event.user_id ? { ...f, online: event.online } : f)))
      return
    }
    if (event.type !== 'message') return

    const id = event.conversation_id
    addMessage(event)
    if (!conversations?.some((c) => c.id === id)) {
      loadConversations() // someone started a conversation with us
      return
    }
    const mine = event.sender_id === me?.id
    const seen = id === active
    setConversations((list) => bump(list, id, event, mine || seen ? 0 : 1))
    if (seen && !mine) markRead(id)
  })

  // one socket for the whole app; reconnects after a drop and reloads what it missed
  useEffect(() => {
    let socket
    let retry
    let stopped = false
    let reconnecting = false

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
      socket = new WebSocket(`${protocol}://${window.location.host}/ws?token=${getToken()}`)
      socket.onopen = () => {
        setConnected(true)
        if (reconnecting) {
          loadConversations()
          loadFriends()
        }
      }
      socket.onmessage = (e) => handleEvent(JSON.parse(e.data))
      socket.onclose = () => {
        setConnected(false)
        if (stopped) return
        reconnecting = true
        retry = setTimeout(connect, 2000)
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(retry)
      socket.close()
    }
  }, [loadConversations, loadFriends])

  // opening a tab: fetch its history once and mark it read
  const onActivate = useEffectEvent(() => {
    const conversation = conversations?.find((c) => c.id === active)
    if (!conversation) return
    if (!messages[active]) {
      api(`/conversations/${active}/messages`)
        .then((list) => setMessages((all) => ({ ...all, [active]: list })))
        .catch((err) => setError(err.message))
    }
    if (conversation.unread) {
      setUnreadAtOpen((all) => ({ ...all, [active]: conversation.unread }))
      setConversations((list) => list.map((c) => (c.id === active ? { ...c, unread: 0 } : c)))
      markRead(active)
    }
  })
  const loaded = conversations !== null
  useEffect(() => {
    onActivate()
  }, [active, loaded])

  function openTab(id) {
    setOpen((list) => (list.includes(id) ? list : [...list, id]))
    setActive(id)
  }

  function openFriendsTab() {
    // like Discord, the friends page sits first
    setOpen((list) => (list.includes(FRIENDS_TAB) ? list : [FRIENDS_TAB, ...list]))
    setActive(FRIENDS_TAB)
  }

  const statusOf = (userId) => (friends.find((f) => f.id === userId)?.online ? 'online' : 'offline')

  // tabs saved in localStorage may point to conversations that are gone, so show only real ones
  const tabs = open.flatMap((id) => {
    if (id === FRIENDS_TAB) return [{ id, label: 'Friends', icon: <PeopleIcon size={14} />, dot: requests.length > 0 }]
    const c = conversations?.find((x) => x.id === id)
    if (!c) return []
    const name = displayName(c.user)
    return [{ id, label: name, icon: <Avatar id={c.user.id} name={name} status={statusOf(c.user.id)} size="xs" />, dot: c.unread > 0 }]
  })
  const current = conversations?.find((c) => c.id === active)

  function closeTab(id) {
    const ids = tabs.map((c) => c.id)
    const index = ids.indexOf(id)
    const rest = ids.filter((x) => x !== id)
    setOpen(rest)
    if (active === id) setActive(rest[Math.min(index, rest.length - 1)] ?? null)
  }

  async function openFriend(friend) {
    const existing = conversations.find((c) => c.user.id === friend.id)
    if (existing) return openTab(existing.id)
    try {
      const { conversation_id } = await api(`/conversation?other_id=${friend.id}`, { method: 'POST' })
      await loadConversations()
      openTab(conversation_id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function addFriend(nickname) {
    let user
    try {
      user = await api(`/friends/lookup?nickname=${encodeURIComponent(nickname)}`)
    } catch (err) {
      throw err.status === 404 ? new Error('No one has that nickname.') : err
    }
    try {
      const { status } = await api(`/friends/${user.id}`, { method: 'POST' })
      await loadFriends()
      return status === 'accepted' ? `You and ${user.nickname} are now friends.` : `Friend request sent to ${user.nickname}.`
    } catch (err) {
      if (err.status === 400) throw new Error('That is your own nickname.')
      if (err.status === 409) throw new Error('You are already friends, or a request is pending.')
      throw err
    }
  }

  async function accept(requester) {
    try {
      await api(`/friends/${requester.id}`, { method: 'POST' }) // inviting back accepts, like Discord
      await loadFriends()
    } catch (err) {
      setError(err.message)
    }
  }

  async function setNickname(nickname) {
    try {
      setMe(await api('/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname }),
      }))
    } catch (err) {
      // shortcut: the backend has no friendly error for a taken nickname yet, so a 500 most likely means that
      throw err.status === 500 ? new Error('Could not save. That nickname may be taken.') : err
    }
  }

  async function send(content) {
    const message = await postJson(`/conversations/${active}/messages`, { content })
    addMessage(message)
    setUnreadAtOpen((all) => ({ ...all, [active]: 0 }))
    setConversations((list) => bump(list, active, message, 0))
  }

  if (!me || !conversations) {
    return <main className="loading" role={error ? 'alert' : undefined}>{error || 'Loading…'}</main>
  }

  return (
    <div className="app">
      <Sidebar
        me={me}
        connected={connected}
        conversations={conversations}
        requests={requests}
        active={active}
        statusOf={statusOf}
        onOpenConversation={openTab}
        onOpenFriends={openFriendsTab}
        onSetNickname={setNickname}
        onLogout={logout}
      />
      <section className="main">
        <Tabs tabs={tabs} active={active} onSelect={setActive} onClose={closeTab} />
        {error && (
          <p className="banner" role="alert">
            <span>{error}</span>
            <button type="button" className="icon" aria-label="Dismiss" onClick={() => setError('')}>×</button>
          </p>
        )}
        {active === FRIENDS_TAB ? (
          <FriendsPage friends={friends} requests={requests} onMessage={openFriend} onAccept={accept} onAddFriend={addFriend} />
        ) : current ? (
          <Chat
            key={current.id}
            conversation={current}
            me={me}
            status={statusOf(current.user.id)}
            messages={messages[current.id]}
            unreadAtOpen={unreadAtOpen[current.id] ?? 0}
            onSend={send}
          />
        ) : (
          <div className="empty">
            <div>
              <h2>No conversation open</h2>
              <p>Pick a conversation on the left, or open Friends with the people icon above.</p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
