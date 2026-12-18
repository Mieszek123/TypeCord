const GRADIENTS = ['g1', 'g2', 'g3', 'g4', 'g5']

// the same user always gets the same colour
function gradientFor(id) {
  let hash = 0
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length]
}

// status: 'online' | 'offline' | undefined (no dot)
export default function Avatar({ id, name, status, size = '', mine = false }) {
  return (
    <span className={`av ${size}`}>
      <span className={`avatar ${mine ? 'gme' : gradientFor(id)}`} aria-hidden="true">
        {(name?.[0] ?? '?').toUpperCase()}
      </span>
      {status && <span className={`status ${status}`} title={status === 'online' ? 'Online' : 'Offline'} />}
    </span>
  )
}
