// Chrome-like tabs: click to switch, × or middle click to close
// tabs: [{ id, label, icon, dot }] built by Home (conversations and the "Friends" tab)
export default function Tabs({ tabs, active, onSelect, onClose }) {
  return (
    <div className="tabs" role="tablist" aria-label="Open tabs">
      {tabs.map((t) => {
        const isActive = t.id === active
        return (
          <div
            key={t.id}
            className={`tab${isActive ? ' active' : ''}`}
            role="tab"
            tabIndex={0}
            aria-selected={isActive}
            onClick={() => onSelect(t.id)}
            // preventDefault stops the middle-button autoscroll on mousedown
            onMouseDown={(e) => e.button === 1 && e.preventDefault()}
            onAuxClick={(e) => e.button === 1 && onClose(t.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(t.id))}
          >
            {t.icon}
            <span className="name">{t.label}</span>
            {t.dot && !isActive && <span className="dot" aria-label="new" />}
            <button
              type="button"
              className="x"
              aria-label={`Close tab ${t.label}`}
              onClick={(e) => {
                e.stopPropagation()
                onClose(t.id)
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
