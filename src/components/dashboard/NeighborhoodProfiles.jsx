export default function NeighborhoodProfiles({ data }) {
  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>🏘️</span>
        <h2 style={styles.title}>Neighborhood Profiles</h2>
      </div>

      <div style={styles.profileList}>
        {data.map((profile, idx) => (
          <div key={idx} style={styles.profileCard}>
            <div style={styles.profileHeader}>
              <div style={styles.neighborhoodName}>{profile.neighborhood}</div>
              <div style={styles.conversationCount}>{profile.conversationCount}</div>
            </div>

            <div style={styles.profileGrid}>
              <div style={styles.statItem}>
                <div style={styles.statLabel}>Top Concern</div>
                <div style={styles.statValue}>
                  {profile.topTopic === 'N/A' ? 'Various' : formatTopic(profile.topTopic)}
                </div>
                <div style={styles.statSubtext}>
                  {profile.topicCount > 0 && `${profile.topicCount} conversations`}
                </div>
              </div>

              <div style={styles.statItem}>
                <div style={styles.statLabel}>Avg Lot Size</div>
                <div style={styles.statValue}>
                  {profile.avgLotSize > 0
                    ? `${profile.avgLotSize.toLocaleString()} sq ft`
                    : 'N/A'}
                </div>
              </div>

              <div style={styles.statItem}>
                <div style={styles.statLabel}>Dominant Zone</div>
                <div style={styles.statValue}>{profile.dominantZone}</div>
                <div style={styles.statSubtext}>{profile.zonePercentage}% of properties</div>
              </div>
            </div>

            {profile.topTopic !== 'N/A' && shouldShowInsight(profile) && (
              <div style={styles.insight}>
                <span style={styles.insightIcon}>💡</span>
                <span style={styles.insightText}>{generateInsight(profile)}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function formatTopic(topic) {
  const formatted = {
    adu: 'ADUs',
    permits: 'Permits',
    trees: 'Trees',
    setbacks: 'Setbacks',
    parking: 'Parking',
    height: 'Height',
    enforcement: 'Enforcement',
    shoreline: 'Shoreline',
  }
  return formatted[topic] || topic
}

function shouldShowInsight(profile) {
  // Show insight if there's a dominant concern (>50% of conversations)
  const dominance = (profile.topicCount / profile.conversationCount) * 100
  return dominance > 50
}

function generateInsight(profile) {
  const dominance = ((profile.topicCount / profile.conversationCount) * 100).toFixed(0)

  const insights = {
    adu: `${dominance}% of questions are about ADUs. Consider hosting an ADU information session.`,
    permits: `Permit questions dominate (${dominance}%). Simplify permit guidance for this area.`,
    trees: `Tree concerns are high (${dominance}%). Residents may benefit from urban forestry resources.`,
    parking: `Parking is a major concern (${dominance}%). Review parking requirements for this zone.`,
    setbacks: `Setback questions frequent (${dominance}%). Create visual guides for ${profile.dominantZone} zones.`,
  }

  return (
    insights[profile.topTopic] ||
    `${formatTopic(profile.topTopic)} questions are prevalent (${dominance}%).`
  )
}

const styles = {
  container: {
    backgroundColor: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '20px',
  },
  icon: {
    fontSize: '24px',
  },
  title: {
    fontSize: '20px',
    fontWeight: '600',
    color: '#2d3748',
    margin: 0,
  },
  profileList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  profileCard: {
    padding: '16px',
    backgroundColor: '#f7fafc',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
  },
  profileHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
    paddingBottom: '12px',
    borderBottom: '1px solid #e2e8f0',
  },
  neighborhoodName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#2d3748',
  },
  conversationCount: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#4299e1',
  },
  profileGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px',
    marginBottom: '12px',
  },
  statItem: {
    textAlign: 'center',
  },
  statLabel: {
    fontSize: '11px',
    color: '#718096',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '4px',
  },
  statValue: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: '2px',
  },
  statSubtext: {
    fontSize: '11px',
    color: '#a0aec0',
  },
  insight: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
    padding: '12px',
    backgroundColor: '#ebf8ff',
    borderRadius: '6px',
    marginTop: '8px',
  },
  insightIcon: {
    fontSize: '16px',
    flexShrink: 0,
  },
  insightText: {
    fontSize: '12px',
    color: '#2c5282',
    lineHeight: '1.4',
  },
}
