import { useState } from 'react'
import Avatar from './Avatar.jsx'
import { displayName } from '../format.js'

export function PeopleIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

const FILTERS = [
  ['online', 'Online'],
  ['all', 'All'],
  ['pending', 'Pending'],
]

// the "Friends" tab, like Discord's friends page: filters on top, one row per person
export default function FriendsPage({ friends, requests, onMessage, onAccept, onAddFriend }) {
  const [filter, setFilter] = useState(requests.length ? 'pending' : 'online')
  const [nickname, setNickname] = useState('')
  const [result, setResult] = useState(null) // { ok, text }

  async function addFriend(event) {
    event.preventDefault()
    const value = nickname.trim()
    if (!value) return
    try {
      setResult({ ok: true, text: await onAddFriend(value) })
      setNickname('')
    } catch (err) {
      setResult({ ok: false, text: err.message })
    }
  }

  const online = friends.filter((f) => f.online)
  const people = filter === 'online' ? online : filter === 'all' ? friends : requests
  const EMPTY = {
    online: 'None of your friends are online right now.',
    all: 'No friends yet. Add someone by their nickname.',
    pending: 'No pending requests.',
  }
  const LABEL = { online: 'Online', all: 'All friends', pending: 'Pending' }

  return (
    <div className="chat">
      <div className="head friends-head">
        <PeopleIcon />
        <span className="title">Friends</span>
        <span className="sep" aria-hidden="true" />
        <div className="filters" role="tablist" aria-label="Friend filter">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              className="filter"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
            >
              {label}
              {key === 'pending' && requests.length > 0 && <span className="count">{requests.length}</span>}
            </button>
          ))}
          <button type="button" role="tab" className="filter add" aria-selected={filter === 'add'} onClick={() => setFilter('add')}>
            Add friend
          </button>
        </div>
      </div>

      {filter === 'add' ? (
        <div className="friends-body">
          <h2 className="friends-title">Add friend</h2>
          <p className="friends-lead">Enter the nickname of the person you want to add. If they already invited you, you become friends right away.</p>
          <form className="field add-form" onSubmit={addFriend}>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Nickname, e.g. kasia"
              aria-label="Friend's nickname"
              autoFocus
            />
            <button type="submit" className="primary" disabled={!nickname.trim()}>Send friend request</button>
          </form>
          {result && <p className={result.ok ? 'ok' : 'error'} role={result.ok ? 'status' : 'alert'}>{result.text}</p>}
        </div>
      ) : (
        <div className="friends-body">
          <div className="list-label">{LABEL[filter]} — {people.length}</div>
          {people.length === 0 && <p className="hint">{EMPTY[filter]}</p>}
          {people.map((p) => {
            const name = displayName(p)
            const pending = filter === 'pending'
            return (
              <div key={p.id} className="person">
                <Avatar id={p.id} name={name} status={pending ? undefined : p.online ? 'online' : 'offline'} />
                <span className="text">
                  <span className="name">{name}</span>
                  <span className="sub">{pending ? 'Incoming friend request' : p.online ? 'Online' : 'Offline'}</span>
                </span>
                {pending ? (
                  <button type="button" className="round accept" aria-label={`Accept request from ${name}`} title="Accept" onClick={() => onAccept(p)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                  </button>
                ) : (
                  <button type="button" className="round" aria-label={`Message ${name}`} title="Message" onClick={() => onMessage(p)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
