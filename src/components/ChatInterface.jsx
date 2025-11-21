import { useState, useRef, useEffect } from 'react'
import MessageBubble from './MessageBubble'
import MessageInput from './MessageInput'
import SMCCodeViewer from './SMCCodeViewer'

export default function ChatInterface({ address, onSaveConversation }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `I'll help you understand building requirements for ${address}. What would you like to know?`,
      timestamp: new Date().toISOString(),
    },
  ])
  const [loading, setLoading] = useState(false)
  const [thinkingMode, setThinkingMode] = useState(null)
  const [propertyData, setPropertyData] = useState(null)
  const [allCitations, setAllCitations] = useState([])
  const [activeCitation, setActiveCitation] = useState(null)
  const messagesEndRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = async (question) => {
    // Add user message
    const userMessage = {
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    }
    setMessages(prev => [...prev, userMessage])
    setLoading(true)
    setThinkingMode({ status: 'analyzing', tools: [] })

    // Create placeholder assistant message that we'll update as we stream
    const assistantMessageId = Date.now()
    const assistantMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      citations: [],
      timestamp: new Date().toISOString(),
    }
    setMessages(prev => [...prev, assistantMessage])

    try {
      // Call API with SSE
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address,
          question,
          conversationHistory: messages,
        }),
      })

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))

              if (data.type === 'property' && !propertyData) {
                setPropertyData(data.data)
              } else if (data.type === 'content') {
                // Stream content token by token
                setMessages(prev => prev.map(msg =>
                  msg.id === assistantMessageId
                    ? { ...msg, content: msg.content + data.content }
                    : msg
                ))
              } else if (data.type === 'tools') {
                setThinkingMode({ status: 'executing', tools: data.tools })
              } else if (data.type === 'citations') {
                // Update final citations
                setMessages(prev => prev.map(msg =>
                  msg.id === assistantMessageId
                    ? { ...msg, citations: data.citations }
                    : msg
                ))
                // Add to global citations collection
                if (data.citations && data.citations.length > 0) {
                  setAllCitations(prev => {
                    const existing = new Set(prev.map(c => c.citation))
                    const newCitations = data.citations.filter(c => !existing.has(c.citation))
                    return [...prev, ...newCitations]
                  })
                }
              } else if (data.type === 'done') {
                // Stream complete
              } else if (data.type === 'error') {
                console.error('Stream error:', data.error)
                setMessages(prev => prev.map(msg =>
                  msg.id === assistantMessageId
                    ? { ...msg, content: 'Sorry, I encountered an error. Please try again.' }
                    : msg
                ))
              }
            } catch (e) {
              console.error('Failed to parse SSE data:', e)
            }
          }
        }
      }
    } catch (error) {
      console.error('Error:', error)
      setMessages(prev => prev.map(msg =>
        msg.id === assistantMessageId
          ? { ...msg, content: 'Sorry, I encountered an error. Please try again.' }
          : msg
      ))
    } finally {
      setLoading(false)
      setThinkingMode(null)
    }
  }

  const handleSave = async () => {
    try {
      const conversation = {
        conversation_id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        address: {
          full: address,
        },
        messages,
      }

      await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(conversation),
      })

      alert('Conversation saved successfully!')
      if (onSaveConversation) {
        onSaveConversation(conversation)
      }
    } catch (error) {
      console.error('Error saving:', error)
      alert('Failed to save conversation')
    }
  }

  const handleCitationClick = (citation) => {
    setActiveCitation(citation)
  }

  return (
    <div style={styles.splitContainer}>
      {/* Left Panel - SMC Code Viewer */}
      <div style={styles.leftPanel}>
        <SMCCodeViewer citations={allCitations} activeCitation={activeCitation} />
      </div>

      {/* Right Panel - Chat */}
      <div style={styles.container}>
        <div style={styles.header}>
          <h2 style={styles.title}>RainyDayFriend Chat</h2>
          <p style={styles.address}>{address}</p>
        </div>

      {/* Property Information Card */}
      {propertyData && (
        <div style={styles.propertyCard}>
          <div style={styles.propertyHeader}>
            <span style={styles.propertyIcon}>🏠</span>
            <span style={styles.propertyTitle}>Property Information</span>
          </div>
          <div style={styles.propertyGrid}>
            <div style={styles.propertyItem}>
              <div style={styles.propertyLabel}>Address</div>
              <div style={styles.propertyValue}>{propertyData.address}</div>
            </div>
            <div style={styles.propertyItem}>
              <div style={styles.propertyLabel}>Parcel Number</div>
              <div style={styles.propertyValue}>{propertyData.parcelNumber}</div>
            </div>
            <div style={styles.propertyItem}>
              <div style={styles.propertyLabel}>Zoning</div>
              <div style={styles.propertyValue}>{propertyData.zoneClassification}</div>
            </div>
            <div style={styles.propertyItem}>
              <div style={styles.propertyLabel}>Lot Size</div>
              <div style={styles.propertyValue}>
                {propertyData.lotSizeSqFt?.toLocaleString()} sq ft
                {propertyData.lotSizeAcres && (
                  <div style={styles.propertySubvalue}>
                    ({propertyData.lotSizeAcres.toFixed(2)} acres)
                  </div>
                )}
              </div>
            </div>
            <div style={styles.propertyItem}>
              <div style={styles.propertyLabel}>Property Type</div>
              <div style={styles.propertyValue}>{propertyData.propertyType}</div>
            </div>
            <div style={styles.propertyItem}>
              <div style={styles.propertyLabel}>Jurisdiction</div>
              <div style={styles.propertyValue}>{propertyData.jurisdiction}</div>
            </div>
          </div>
          <div style={styles.propertySource}>
            ✅ Data from King County GIS
          </div>
        </div>
      )}

      <div style={styles.messages}>
        {messages.map((msg, idx) => (
          <MessageBubble key={idx} message={msg} onCitationClick={handleCitationClick} />
        ))}
        {loading && thinkingMode && (
          <div style={styles.thinkingContainer}>
            <div style={styles.thinkingHeader}>
              <span style={styles.thinkingIcon}>🤔</span>
              <span style={styles.thinkingText}>
                {thinkingMode.status === 'analyzing' ? 'Thinking...' : 'Executing tools...'}
              </span>
            </div>
            {thinkingMode.tools.length > 0 && (
              <div style={styles.toolsList}>
                {thinkingMode.tools.map((tool, idx) => (
                  <div key={idx} style={styles.toolItem}>
                    <span style={styles.toolIcon}>🔧</span>
                    <span style={styles.toolName}>{tool.name.replace(/_/g, ' ')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {loading && !thinkingMode && (
          <div style={styles.loading}>
            <div style={styles.dot}></div>
            <div style={styles.dot}></div>
            <div style={styles.dot}></div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div style={styles.footer}>
        <button onClick={handleSave} style={styles.saveButton}>
          Save Conversation
        </button>
      </div>

      <MessageInput onSend={handleSend} disabled={loading} />
      </div>
    </div>
  )
}

const styles = {
  splitContainer: {
    display: 'flex',
    height: '100vh',
    overflow: 'hidden',
  },
  leftPanel: {
    width: '40%',
    minWidth: '400px',
    maxWidth: '600px',
    height: '100vh',
    overflow: 'hidden',
  },
  container: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    height: '100vh',
    backgroundColor: 'white',
    overflow: 'hidden',
  },
  header: {
    padding: '20px',
    borderBottom: '1px solid #ddd',
    backgroundColor: '#f8f8f8',
  },
  title: {
    fontSize: '20px',
    marginBottom: '5px',
  },
  address: {
    fontSize: '14px',
    color: '#666',
  },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '20px',
    backgroundColor: '#fff',
  },
  loading: {
    display: 'flex',
    gap: '5px',
    padding: '10px',
  },
  dot: {
    width: '8px',
    height: '8px',
    backgroundColor: '#999',
    borderRadius: '50%',
    animation: 'bounce 1.4s infinite ease-in-out',
  },
  thinkingContainer: {
    backgroundColor: '#f0f7ff',
    border: '1px solid #a8d5ff',
    borderRadius: '12px',
    padding: '12px 16px',
    marginBottom: '15px',
    maxWidth: '70%',
  },
  thinkingHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
  },
  thinkingIcon: {
    fontSize: '18px',
  },
  thinkingText: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#0066cc',
  },
  toolsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginTop: '8px',
  },
  toolItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    color: '#555',
    padding: '4px 8px',
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: '6px',
  },
  toolIcon: {
    fontSize: '14px',
  },
  toolName: {
    textTransform: 'capitalize',
  },
  footer: {
    padding: '10px 20px',
    borderTop: '1px solid #ddd',
    backgroundColor: '#f8f8f8',
  },
  saveButton: {
    padding: '8px 16px',
    fontSize: '14px',
    backgroundColor: '#28a745',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  propertyCard: {
    backgroundColor: '#fff',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    margin: '15px 20px',
    padding: '16px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
  },
  propertyHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '12px',
    paddingBottom: '8px',
    borderBottom: '1px solid #e0e0e0',
  },
  propertyIcon: {
    fontSize: '20px',
  },
  propertyTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#333',
  },
  propertyGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '12px',
    marginBottom: '12px',
  },
  propertyItem: {
    padding: '10px',
    backgroundColor: '#f8f9fa',
    borderRadius: '6px',
    border: '1px solid #e9ecef',
  },
  propertyLabel: {
    fontSize: '11px',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '4px',
  },
  propertyValue: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#333',
  },
  propertySubvalue: {
    fontSize: '12px',
    color: '#666',
    fontWeight: 'normal',
    marginTop: '2px',
  },
  propertySource: {
    fontSize: '12px',
    color: '#28a745',
    paddingTop: '8px',
    borderTop: '1px solid #e0e0e0',
  },
}
