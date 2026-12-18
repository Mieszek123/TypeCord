import { useState } from 'react'
import Avatar from './Avatar.jsx'
import { PeopleIcon } from './FriendsPage.jsx'
import { displayName, shortTime } from '../format.js'

export default function Sidebar({
  me, connected, conversations, requests, active, statusOf,
  onOpenConversation, onOpenFriends, onSetNickname, onLogout,
}) {
  const [editingNick, setEditingNick] = useState(false)

  return (
    <aside className="sidebar" aria-label="Conversations">
      <div className="brand">
        <span className="mark" aria-hidden="true">T</span>
        <span className="brand-name">TypeCord</span>
        <button
          type="button"
          className="icon people"
          aria-label="Friends"
          aria-pressed={active === 'friends'}
          onClick={onOpenFriends}
        >
          <PeopleIcon />
          {requests.length > 0 && <span className="badge">{requests.length}</span>}
        </button>
      </div>

      <nav className="nav">
        <div className="section">Conversations</div>
        {conversations.length === 0 && <p className="hint">No conversations yet. Click the people icon above and pick a friend.</p>}
        {conversations.map((c) => {
          const name = displayName(c.user)
          const last = c.last_message
          const preview = last ? (last.sender_id === me.id ? 'You: ' : '') + last.content : 'No messages yet'
          return (
            <button
              key={c.id}
              type="button"
              className={`item${c.id === active ? ' active' : ''}${c.unread ? ' unread' : ''}`}
              onClick={() => onOpenConversation(c.id)}
            >
              <Avatar id={c.user.id} name={name} status={statusOf(c.user.id)} />
              <span className="text"><span className="name">{name}</span><span className="sub">{preview}</span></span>
              <span className="side">
                {last && <span className="time">{shortTime(last.created_at)}</span>}
                {c.unread > 0 && <span className="count">{c.unread}</span>}
              </span>
            </button>
          )
        })}
      </nav>

      <div className="me-box">
        {(editingNick || !me.nickname) && (
          <NicknameForm
            current={me.nickname}
            onSave={onSetNickname}
            onDone={() => setEditingNick(false)}
            canCancel={Boolean(me.nickname)}
          />
        )}
        <div className="me">
          <Avatar id={me.id} name={me.nickname ?? me.email} status={connected ? 'online' : 'offline'} mine />
          <span className="who">
            <span className="nick">{me.nickname ?? me.email}</span>
            <span className="sub">{connected ? 'Online' : 'Connecting…'}</span>
          </span>
          <button
            type="button"
            className="icon"
            aria-label="Change nickname"
            aria-pressed={editingNick}
            onClick={() => setEditingNick(!editingNick)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
          </button>
          <button type="button" className="icon" aria-label="Log out" onClick={onLogout}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>
          </button>
        </div>
      </div>
    </aside>
  )
}

function NicknameForm({ current, onSave, onDone, canCancel }) {
  const [value, setValue] = useState(current ?? '')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await onSave(value.trim())
      onDone()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form className="nick-form" onSubmit={submit}>
      <span>{current ? 'Change nickname' : 'Set a nickname so friends can find you'}</span>
      <div className="row">
        <label className="field">
          <input value={value} onChange={(e) => setValue(e.target.value)} minLength={3} maxLength={32} required aria-label="Nickname" autoFocus />
        </label>
        <button type="submit" className="ghost">Save</button>
        {canCancel && <button type="button" className="ghost" onClick={onDone}>Cancel</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}
