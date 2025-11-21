export default function MessageBubble({ message, onCitationClick }) {
  const isUser = message.role === 'user'

  const handleCitationClick = (citationText) => {
    if (onCitationClick) {
      onCitationClick(citationText)
    }
  }

  return (
    <div style={{
      ...styles.container,
      justifyContent: isUser ? 'flex-end' : 'flex-start',
    }}>
      <div style={{
        ...styles.bubble,
        backgroundColor: isUser ? '#0084ff' : '#e5e5ea',
        color: isUser ? 'white' : '#000',
      }}>
        <div style={styles.content}>{message.content}</div>

        {message.citations && message.citations.length > 0 && (
          <div style={styles.citations}>
            <div style={styles.citationsLabel}>📜 Referenced Sections:</div>
            {message.citations.map((citation, idx) => {
              const citationText = typeof citation === 'string' ? citation : citation.citation
              return (
                <button
                  key={idx}
                  style={styles.citation}
                  onClick={() => handleCitationClick(citationText)}
                  title="Click to view in code panel"
                >
                  § {citationText}
                </button>
              )
            })}
          </div>
        )}

        {message.timestamp && (
          <div style={styles.timestamp}>
            {new Date(message.timestamp).toLocaleTimeString()}
          </div>
        )}
      </div>
    </div>
  )
}

const styles = {
  container: {
    display: 'flex',
    marginBottom: '15px',
  },
  bubble: {
    maxWidth: '70%',
    padding: '12px 16px',
    borderRadius: '18px',
    wordWrap: 'break-word',
  },
  content: {
    fontSize: '15px',
    lineHeight: '1.4',
  },
  citations: {
    marginTop: '10px',
    paddingTop: '8px',
    borderTop: '1px solid rgba(0,0,0,0.1)',
  },
  citationsLabel: {
    fontSize: '11px',
    fontWeight: '600',
    marginBottom: '6px',
    opacity: 0.8,
  },
  citation: {
    fontSize: '12px',
    backgroundColor: 'rgba(255,255,255,0.4)',
    padding: '4px 10px',
    borderRadius: '12px',
    fontWeight: '600',
    border: '1px solid rgba(0,0,0,0.1)',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    marginRight: '6px',
    marginBottom: '6px',
    display: 'inline-block',
  },
  timestamp: {
    fontSize: '11px',
    marginTop: '4px',
    opacity: 0.7,
  },
}
