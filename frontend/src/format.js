// small display helpers shared by the sidebar and the chat

export const displayName = (user) => user?.nickname ?? 'no nickname'

export const sameDay = (a, b) => a.toDateString() === b.toDateString()

export const clock = (date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

// "14:32" today, "12 Dec" before
export function shortTime(iso) {
  const date = new Date(iso)
  return sameDay(date, new Date()) ? clock(date) : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function dayLabel(date) {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (sameDay(date, new Date())) return 'Today'
  if (sameDay(date, yesterday)) return 'Yesterday'
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}
