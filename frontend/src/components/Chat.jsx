import { Fragment, useEffect, useRef, useState } from 'react'
import Avatar from './Avatar.jsx'
import { clock, dayLabel, displayName, sameDay } from '../format.js'

// a new author block starts after this many minutes of silence, like Discord
const GROUP_GAP_MS = 7 * 60 * 1000

// id of the first unread message: walk back over `count` messages from the other person
function firstUnreadId(messages, myId, count) {
  if (!count) return null
  let left = count
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].sender_id !== myId && --left === 0) return messages[i].id
  }
  return null
}

// messages: undefined while loading; unreadAtOpen: how many were unread when the tab was opened
export default function Chat({ conversation, me, status, messages, unreadAtOpen, onSend }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const name = displayName(conversation.user)

  // stick to the newest message
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages?.length])

  async function submit(event) {
    event.preventDefault()
    const content = text.trim()
    if (!content) return
    setText('')
    setError('')
    try {
      await onSend(content)
    } catch (err) {
      setText(content) // give the text back so nothing is lost
      setError(err.message)
    }
    inputRef.current?.focus()
  }

  const newFrom = messages && firstUnreadId(messages, me.id, unreadAtOpen)

  return (
    <div className="chat">
      <div className="head">
        <Avatar id={conversation.user.id} name={name} status={status} size="lg" />
        <div className="who">
          <div className="title">{name}</div>
          <div className="meta">{status === 'online' ? 'Online' : 'Offline'} · <span className="mono">#{conversation.id}</span></div>
        </div>
      </div>

      <div className="messages" ref={listRef}>
        {!messages && <p className="hint">Loading…</p>}
        {messages && (
          <div className="start">
            <h2>{name}</h2>
            <p>This is the beginning of your conversation with {name}.</p>
          </div>
        )}
        {messages?.map((m, i) => {
          const prev = messages[i - 1]
          const date = new Date(m.created_at)
          const newDay = !prev || !sameDay(new Date(prev.created_at), date)
          const isNew = m.id === newFrom
          const first = newDay || isNew || prev.sender_id !== m.sender_id || date - new Date(prev.created_at) > GROUP_GAP_MS
          const mine = m.sender_id === me.id
          const author = mine ? me.nickname ?? me.email : name
          return (
            <Fragment key={m.id}>
              {newDay && <div className="day">{dayLabel(date)}</div>}
              {isNew && <div className="new">New messages</div>}
              <div className={`msg${first ? ' first' : ''}`}>
                {first
                  ? <Avatar id={m.sender_id} name={author} size="lg" mine={mine} />
                  : <span className="gutter">{clock(date)}</span>}
                <div>
                  {first && <div className="line"><span className="author">{author}</span><span className="when">{clock(date)}</span></div>}
                  <p>{m.content}</p>
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>

      <form className="composer" onSubmit={submit}>
        <div className="field">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Message @${name}`}
            aria-label="Message"
            maxLength={2000}
            autoFocus
          />
          <button type="submit" className="primary" disabled={!text.trim()}>Send</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </div>
  )
}
