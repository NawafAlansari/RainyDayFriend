import { seattleTheme, applyCardStyle } from '../../styles/seattleTheme'

export default function TopicsOverview({ data }) {
  const maxCount = data.topTopics[0]?.count || 1

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>🏷️</span>
        <h2 style={styles.title}>Topics & Concerns</h2>
      </div>

      <div style={styles.topicList}>
        {data.topTopics.map((item, idx) => (
          <div key={idx} style={styles.topicItem}>
            <div style={styles.topicHeader}>
              <span style={styles.topicIcon}>{getTopicIcon(item.topic)}</span>
              <div style={styles.topicInfo}>
                <div style={styles.topicName}>{formatTopicName(item.topic)}</div>
                <div style={styles.topicStats}>
                  {item.count} conversations ({item.percentage}%)
                </div>
              </div>
              <div style={styles.topicCount}>{item.count}</div>
            </div>
            <div style={styles.topicBar}>
              <div
                style={{
                  ...styles.topicBarFill,
                  width: `${(item.count / maxCount) * 100}%`,
                  backgroundColor: getColorForTopic(item.topic),
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {data.topTopics.length === 0 && (
        <div style={styles.noData}>
          <div style={styles.noDataIcon}>📊</div>
          <div style={styles.noDataText}>
            No topic data available yet. Topics will appear as conversations are tagged.
          </div>
        </div>
      )}
    </div>
  )
}

function getTopicIcon(topic) {
  const icons = {
    adu: '🏠',
    permits: '📋',
    trees: '🌳',
    setbacks: '📏',
    parking: '🅿️',
    height: '📐',
    enforcement: '⚖️',
    shoreline: '🌊',
  }
  return icons[topic] || '📌'
}

function formatTopicName(topic) {
  const names = {
    adu: 'ADU / Accessory Dwelling Units',
    permits: 'Permits & Applications',
    trees: 'Tree Protection & Removal',
    setbacks: 'Setbacks & Lot Lines',
    parking: 'Parking Requirements',
    height: 'Height Restrictions',
    enforcement: 'Code Enforcement',
    shoreline: 'Shoreline Regulations',
  }
  return names[topic] || topic.charAt(0).toUpperCase() + topic.slice(1)
}

function getColorForTopic(topic) {
  const colors = {
    adu: '#48bb78',
    permits: '#4299e1',
    trees: '#38b2ac',
    setbacks: '#ed8936',
    parking: '#9f7aea',
    height: '#ecc94b',
    enforcement: '#f56565',
    shoreline: '#667eea',
  }
  return colors[topic] || '#718096'
}

const styles = {
  container: applyCardStyle(),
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
    fontWeight: 700,
    color: seattleTheme.colors.navy,
    margin: 0,
    fontFamily: seattleTheme.fonts.heading,
  },
  topicList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  topicItem: {
    padding: '12px',
    backgroundColor: seattleTheme.colors.sky,
    borderRadius: '12px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  topicHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '8px',
  },
  topicIcon: {
    fontSize: '24px',
  },
  topicInfo: {
    flex: 1,
  },
  topicName: {
    fontSize: '14px',
    fontWeight: 600,
    color: seattleTheme.colors.slate,
    marginBottom: '2px',
  },
  topicStats: {
    fontSize: '12px',
    color: seattleTheme.colors.muted,
  },
  topicCount: {
    fontSize: '18px',
    fontWeight: 700,
    color: seattleTheme.colors.navy,
  },
  topicBar: {
    width: '100%',
    height: '6px',
    backgroundColor: '#dfe8ef',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  topicBarFill: {
    height: '100%',
    transition: 'width 0.3s ease',
  },
  noData: {
    textAlign: 'center',
    padding: '40px 20px',
  },
  noDataIcon: {
    fontSize: '48px',
    marginBottom: '16px',
  },
  noDataText: {
    fontSize: '14px',
    color: seattleTheme.colors.muted,
    lineHeight: '1.5',
  },
}
