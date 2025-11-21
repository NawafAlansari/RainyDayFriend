import { useEffect, useRef } from 'react'

export default function SMCCodeViewer({ citations, activeCitation }) {
  const viewerRef = useRef(null)
  const citationRefs = useRef({})

  // Scroll to active citation
  useEffect(() => {
    if (activeCitation && citationRefs.current[activeCitation]) {
      citationRefs.current[activeCitation].scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }
  }, [activeCitation])

  if (citations.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <span style={styles.icon}>📜</span>
          <h3 style={styles.title}>Seattle Municipal Code</h3>
        </div>
        <div style={styles.empty}>
          <div style={styles.emptyIcon}>📋</div>
          <div style={styles.emptyText}>
            SMC sections will appear here as they're referenced in the conversation
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>📜</span>
        <h3 style={styles.title}>Referenced Code Sections</h3>
        <span style={styles.badge}>{citations.length}</span>
      </div>

      <div style={styles.citationsContainer} ref={viewerRef}>
        {citations.map((citation, idx) => (
          <div
            key={idx}
            ref={el => (citationRefs.current[citation.citation] = el)}
            style={{
              ...styles.citationCard,
              ...(activeCitation === citation.citation ? styles.citationCardActive : {}),
            }}
          >
            <div style={styles.citationHeader}>
              <div style={styles.citationNumber}>
                <span style={styles.citationIcon}>§</span>
                {citation.citation}
              </div>
              {citation.relevance && (
                <div style={styles.relevanceBadge}>
                  {Math.round(citation.relevance * 100)}% match
                </div>
              )}
            </div>

            {citation.title && (
              <div style={styles.citationTitle}>{citation.title}</div>
            )}

            <div style={styles.citationContent}>
              {highlightSearchTerms(citation.content, citation.searchTerms)}
            </div>

            {citation.url && (
              <a
                href={citation.url}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.citationLink}
              >
                View full section →
              </a>
            )}
          </div>
        ))}
      </div>

      <div style={styles.footer}>
        <div style={styles.footerText}>
          💡 Click on citations in the chat to highlight them here
        </div>
      </div>
    </div>
  )
}

function highlightSearchTerms(content, searchTerms) {
  if (!content || !searchTerms || searchTerms.length === 0) {
    return <span style={styles.contentText}>{content}</span>
  }

  // Create a regex that matches any of the search terms (case-insensitive)
  const terms = searchTerms.filter(t => t && t.length > 2) // Filter out short terms
  if (terms.length === 0) {
    return <span style={styles.contentText}>{content}</span>
  }

  const regex = new RegExp(
    `(${terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  )

  const parts = content.split(regex)

  return (
    <span style={styles.contentText}>
      {parts.map((part, idx) => {
        const isHighlight = terms.some(term =>
          part.toLowerCase().includes(term.toLowerCase())
        )
        return isHighlight ? (
          <mark key={idx} style={styles.highlight}>
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      })}
    </span>
  )
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: '#f8f9fa',
    borderRight: '2px solid #e0e0e0',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '16px 20px',
    backgroundColor: '#2d3748',
    color: 'white',
    borderBottom: '2px solid #1a202c',
  },
  icon: {
    fontSize: '22px',
  },
  title: {
    fontSize: '18px',
    fontWeight: '600',
    margin: 0,
    flex: 1,
  },
  badge: {
    backgroundColor: '#4299e1',
    color: 'white',
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '600',
  },
  citationsContainer: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px',
  },
  citationCard: {
    backgroundColor: 'white',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '12px',
    border: '2px solid #e0e0e0',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    transition: 'all 0.3s ease',
  },
  citationCardActive: {
    border: '2px solid #4299e1',
    boxShadow: '0 4px 12px rgba(66, 153, 225, 0.3)',
    transform: 'scale(1.02)',
  },
  citationHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '12px',
    paddingBottom: '8px',
    borderBottom: '1px solid #e0e0e0',
  },
  citationNumber: {
    fontSize: '16px',
    fontWeight: '700',
    color: '#2d3748',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  citationIcon: {
    fontSize: '18px',
    color: '#4299e1',
  },
  relevanceBadge: {
    backgroundColor: '#e6ffed',
    color: '#28a745',
    padding: '4px 8px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: '600',
    border: '1px solid #b7e4c7',
  },
  citationTitle: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: '10px',
    fontStyle: 'italic',
  },
  citationContent: {
    fontSize: '13px',
    lineHeight: '1.6',
    color: '#2d3748',
    marginBottom: '12px',
    padding: '12px',
    backgroundColor: '#f7fafc',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
  },
  contentText: {
    display: 'inline',
  },
  highlight: {
    backgroundColor: '#fef08a',
    color: '#854d0e',
    padding: '2px 4px',
    borderRadius: '3px',
    fontWeight: '600',
  },
  citationLink: {
    fontSize: '12px',
    color: '#4299e1',
    textDecoration: 'none',
    fontWeight: '600',
    display: 'inline-block',
    marginTop: '8px',
  },
  empty: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    textAlign: 'center',
  },
  emptyIcon: {
    fontSize: '64px',
    marginBottom: '16px',
    opacity: 0.3,
  },
  emptyText: {
    fontSize: '14px',
    color: '#718096',
    maxWidth: '300px',
    lineHeight: '1.5',
  },
  footer: {
    padding: '12px 16px',
    backgroundColor: '#edf2f7',
    borderTop: '1px solid #cbd5e0',
  },
  footerText: {
    fontSize: '12px',
    color: '#4a5568',
    textAlign: 'center',
  },
}
