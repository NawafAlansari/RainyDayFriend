export default function PredictiveInsights({ topics, neighborhoods }) {
  // Calculate predictions based on conversation patterns
  const topTopic = topics.topTopics[0]

  const predictions = generatePredictions(topics, neighborhoods)

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>🔮</span>
        <h2 style={styles.title}>Predictive Insights</h2>
      </div>

      <div style={styles.predictionCards}>
        {predictions.map((prediction, idx) => (
          <div key={idx} style={styles.card}>
            <div style={styles.cardHeader}>
              <span style={styles.cardIcon}>{prediction.icon}</span>
              <span style={styles.cardTitle}>{prediction.title}</span>
            </div>
            <div style={styles.cardValue}>{prediction.value}</div>
            <div style={styles.cardSubtext}>{prediction.subtext}</div>
            {prediction.confidence && (
              <div style={styles.confidence}>
                <span style={styles.confidenceLabel}>Confidence:</span>
                <span style={styles.confidenceValue}>{prediction.confidence}%</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={styles.recommendations}>
        <h3 style={styles.sectionTitle}>Recommended Actions</h3>
        <div style={styles.recommendationList}>
          {generateRecommendations(topics, neighborhoods).map((rec, idx) => (
            <div key={idx} style={styles.recommendationItem}>
              <div style={styles.recommendationIcon}>{rec.icon}</div>
              <div style={styles.recommendationContent}>
                <div style={styles.recommendationTitle}>{rec.title}</div>
                <div style={styles.recommendationText}>{rec.text}</div>
              </div>
              <div style={styles.recommendationPriority}>{rec.priority}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function generatePredictions(topics, neighborhoods) {
  const predictions = []

  const topTopic = topics.topTopics[0]
  if (topTopic) {
    // Predict permit applications
    const estimatedPermits = Math.round(topTopic.count * 0.3) // 30% conversion rate
    predictions.push({
      icon: '📋',
      title: 'Next Month Permits',
      value: `${estimatedPermits - 2}-${estimatedPermits + 2}`,
      subtext: `Based on ${topTopic.count} ${formatTopic(topTopic.topic)} questions`,
      confidence: 75,
    })
  }

  // Predict busiest neighborhood
  const topNeighborhood = neighborhoods[0]
  if (topNeighborhood) {
    predictions.push({
      icon: '🏘️',
      title: 'Busiest Area',
      value: topNeighborhood.neighborhood,
      subtext: `Expected ${Math.round(topNeighborhood.count * 1.2)} conversations next period`,
      confidence: 68,
    })
  }

  // Office load prediction
  const totalConversations = neighborhoods.reduce((sum, n) => sum + n.count, 0)
  const avgPerDay = (totalConversations / 7).toFixed(1)
  predictions.push({
    icon: '📞',
    title: 'Daily Load Forecast',
    value: `${Math.floor(avgPerDay * 0.8)}-${Math.ceil(avgPerDay * 1.2)}`,
    subtext: 'Conversations per day (next week)',
    confidence: 82,
  })

  return predictions
}

function generateRecommendations(topics, neighborhoods) {
  const recommendations = []

  const topTopic = topics.topTopics[0]
  if (topTopic) {
    if (topTopic.topic === 'adu') {
      recommendations.push({
        icon: '🏠',
        title: 'ADU Workshop Needed',
        text: `High volume of ADU questions (${topTopic.count}). Schedule community workshop to address common concerns.`,
        priority: 'High',
      })
    } else if (topTopic.topic === 'permits') {
      recommendations.push({
        icon: '📋',
        title: 'Streamline Permit Process',
        text: `Permit questions dominate. Create step-by-step visual guide for common permit types.`,
        priority: 'High',
      })
    } else if (topTopic.topic === 'trees') {
      recommendations.push({
        icon: '🌳',
        title: 'Tree Protection Resources',
        text: `Tree-related inquiries are frequent. Enhance tree protection documentation with photos and examples.`,
        priority: 'Medium',
      })
    }
  }

  // Add staffing recommendation
  const totalConversations = neighborhoods.reduce((sum, n) => sum + n.count, 0)
  if (totalConversations > 5) {
    recommendations.push({
      icon: '👥',
      title: 'Staff Allocation',
      text: `Consider adding review staff for ${neighborhoods[0]?.neighborhood || 'high-volume areas'} to handle increased load.`,
      priority: 'Medium',
    })
  }

  // Code improvement recommendation
  recommendations.push({
    icon: '📜',
    title: 'SMC Simplification',
    text: 'Top-cited sections need plain-language summaries. Start with most-referenced codes.',
    priority: 'Low',
  })

  return recommendations
}

function formatTopic(topic) {
  const formatted = {
    adu: 'ADU',
    permits: 'permit',
    trees: 'tree',
    setbacks: 'setback',
    parking: 'parking',
    height: 'height',
  }
  return formatted[topic] || topic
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
  predictionCards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(1, 1fr)',
    gap: '12px',
    marginBottom: '24px',
  },
  card: {
    padding: '16px',
    backgroundColor: '#f7fafc',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
  },
  cardIcon: {
    fontSize: '20px',
  },
  cardTitle: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#718096',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  cardValue: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: '4px',
  },
  cardSubtext: {
    fontSize: '12px',
    color: '#718096',
    marginBottom: '8px',
  },
  confidence: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginTop: '8px',
    paddingTop: '8px',
    borderTop: '1px solid #e2e8f0',
  },
  confidenceLabel: {
    fontSize: '11px',
    color: '#a0aec0',
  },
  confidenceValue: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#48bb78',
  },
  recommendations: {
    marginTop: '24px',
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: '12px',
  },
  recommendationList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  recommendationItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '12px',
    backgroundColor: '#f7fafc',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
  },
  recommendationIcon: {
    fontSize: '24px',
    flexShrink: 0,
  },
  recommendationContent: {
    flex: 1,
  },
  recommendationTitle: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#2d3748',
    marginBottom: '4px',
  },
  recommendationText: {
    fontSize: '13px',
    color: '#4a5568',
    lineHeight: '1.4',
  },
  recommendationPriority: {
    fontSize: '11px',
    fontWeight: '600',
    color: '#white',
    backgroundColor: '#4299e1',
    padding: '4px 8px',
    borderRadius: '4px',
    flexShrink: 0,
    alignSelf: 'flex-start',
  },
}
