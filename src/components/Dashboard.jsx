import { useState, useEffect } from 'react'
import GeographicMap from './dashboard/GeographicMap'
import NeighborhoodProfiles from './dashboard/NeighborhoodProfiles'
import TopicsOverview from './dashboard/TopicsOverview'
import PredictiveInsights from './dashboard/PredictiveInsights'
import { seattleTheme } from '../styles/seattleTheme'

export default function Dashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    try {
      const response = await fetch('/api/analytics')
      if (!response.ok) throw new Error('Failed to fetch analytics')
      const data = await response.json()
      setAnalytics(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>Loading analytics…</div>
      </div>
    )
  }

  if (error) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>Error: {error}</div>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Hi David!</h1>
          <p style={styles.subtitle}>Seattle Department of Construction and Inspection</p>
        </div>
        <div style={styles.badge}>Updated {new Date().toLocaleDateString()}</div>
      </header>

      <section style={styles.summaryGrid}>
        {getSummaryCards(analytics).map(card => (
          <article key={card.label} style={{ ...styles.card, background: card.gradient }}>
            <div style={styles.cardHeader}>
              <span style={styles.cardIcon}>{card.icon}</span>
              <span style={styles.cardChip}>{card.context}</span>
            </div>
            <div>
              <p style={styles.cardValue}>{card.value}</p>
              <p style={styles.cardLabel}>{card.label}</p>
            </div>
          </article>
        ))}
      </section>

      <main style={styles.mainGrid}>
        <div style={styles.leftColumn}>
          <GeographicMap data={analytics.geographic} />
          <TopicsOverview data={analytics.topics} />
        </div>
        <div style={styles.rightColumn}>
          <PredictiveInsights
            topics={analytics.topics}
            neighborhoods={analytics.geographic.neighborhoods}
          />
          <NeighborhoodProfiles data={analytics.neighborhoodProfiles} />
        </div>
      </main>
    </div>
  )
}

function getSummaryCards(analytics) {
  return [
    {
      icon: '💬',
      value: analytics.summary.totalConversations,
      label: 'Total Conversations',
      context: 'citywide',
      gradient: 'linear-gradient(135deg, #0F4C81, #1872A6)',
    },
    {
      icon: '🏘️',
      value: analytics.summary.uniqueNeighborhoods,
      label: 'Active Neighborhoods',
      context: 'coverage',
      gradient: 'linear-gradient(135deg, #0A8A6B, #2BB673)',
    },
    {
      icon: '📜',
      value: analytics.summary.uniqueCitations,
      label: 'SMC Sections Referenced',
      context: 'regulations',
      gradient: 'linear-gradient(135deg, #1F7EA8, #38A1C4)',
    },
    {
      icon: '⚡',
      value: analytics.summary.avgConversationsPerDay,
      label: 'Avg. Conversations / Day',
      context: 'throughput',
      gradient: 'linear-gradient(135deg, #F2C14E, #F59F6C)',
    },
  ]
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: seattleTheme.colors.fog,
    padding: '32px',
    fontFamily: seattleTheme.fonts.body,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderBottom: `1px solid ${seattleTheme.colors.border}`,
    paddingBottom: '18px',
    marginBottom: '32px',
  },
  title: {
    fontFamily: seattleTheme.fonts.heading,
    fontSize: '36px',
    color: seattleTheme.colors.navy,
    margin: '0 0 6px',
  },
  subtitle: {
    fontSize: '16px',
    color: seattleTheme.colors.muted,
    margin: 0,
  },
  badge: {
    fontSize: '12px',
    color: seattleTheme.colors.slate,
    backgroundColor: seattleTheme.colors.sky,
    borderRadius: seattleTheme.radii.chip,
    padding: '6px 14px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '20px',
    marginBottom: '32px',
  },
  card: {
    borderRadius: seattleTheme.radii.card,
    padding: '24px',
    color: '#fff',
    boxShadow: seattleTheme.shadows.card,
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardIcon: {
    fontSize: '32px',
  },
  cardChip: {
    fontSize: '12px',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    backgroundColor: 'rgba(255,255,255,0.3)',
    padding: '4px 10px',
    borderRadius: seattleTheme.radii.chip,
  },
  cardValue: {
    fontSize: '34px',
    fontWeight: 700,
    margin: 0,
  },
  cardLabel: {
    fontSize: '14px',
    margin: 0,
    opacity: 0.85,
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: '1.1fr 0.9fr',
    gap: '24px',
  },
  leftColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  rightColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  loading: {
    textAlign: 'center',
    color: seattleTheme.colors.muted,
    fontSize: '18px',
    padding: '80px 0',
  },
  error: {
    textAlign: 'center',
    color: seattleTheme.colors.danger,
    fontSize: '18px',
    padding: '80px 0',
  },
}
