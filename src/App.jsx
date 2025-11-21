import { useState } from 'react'
import AddressInput from './components/AddressInput'
import ChatInterface from './components/ChatInterface'
import Dashboard from './components/Dashboard'

export default function App() {
  const [view, setView] = useState('home') // 'home', 'chat', 'dashboard'
  const [address, setAddress] = useState(null)

  const handleStartChat = (addr) => {
    setAddress(addr)
    setView('chat')
  }

  const handleSaveConversation = (conversation) => {
    console.log('Conversation saved:', conversation)
  }

  const handleViewChange = (newView) => {
    setView(newView)
  }

  return (
    <div>
      {/* Navigation Bar */}
      <div style={styles.navbar}>
        <div style={styles.navBrand}>RainyDayFriend</div>
        <div style={styles.navLinks}>
          <button
            onClick={() => handleViewChange('home')}
            style={{
              ...styles.navLink,
              ...(view === 'home' ? styles.navLinkActive : {}),
            }}
          >
            Chat
          </button>
          <button
            onClick={() => handleViewChange('dashboard')}
            style={{
              ...styles.navLink,
              ...(view === 'dashboard' ? styles.navLinkActive : {}),
            }}
          >
            Analytics Dashboard
          </button>
        </div>
      </div>

      {/* Content */}
      {view === 'dashboard' ? (
        <Dashboard />
      ) : view === 'chat' && address ? (
        <ChatInterface address={address} onSaveConversation={handleSaveConversation} />
      ) : (
        <AddressInput onStartChat={handleStartChat} />
      )}
    </div>
  )
}

const styles = {
  navbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 32px',
    backgroundColor: '#2d3748',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  navBrand: {
    fontSize: '20px',
    fontWeight: '700',
    color: 'white',
  },
  navLinks: {
    display: 'flex',
    gap: '16px',
  },
  navLink: {
    padding: '8px 16px',
    fontSize: '14px',
    fontWeight: '500',
    color: '#cbd5e0',
    backgroundColor: 'transparent',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  navLinkActive: {
    color: 'white',
    backgroundColor: '#4a5568',
  },
}
