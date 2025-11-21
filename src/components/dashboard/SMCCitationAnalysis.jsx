import { seattleTheme, applyCardStyle } from '../../styles/seattleTheme'

export default function SMCCitationAnalysis({ data }) {
  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>📜</span>
        <h2 style={styles.title}>SMC Citation Intelligence</h2>
      </div>

      <div style={styles.stat}>
        <span style={styles.statLabel}>Total Unique Citations:</span>
        <span style={styles.statValue}>{data.totalUniqueCitations}</span>
      </div>

      <h3 style={styles.sectionTitle}>Most Referenced Sections</h3>

      <div style={styles.citationList}>
        {data.topCitations.map((item, idx) => (
          <div key={idx} style={styles.citationItem}>
            <div style={styles.citationHeader}>
              <span style={styles.citationCode}>{item.citation}</span>
              <span style={styles.citationCount}>{item.count}x</span>
            </div>
            <div style={styles.citationBar}>
              <div
                style={{
                  ...styles.citationBarFill,
                  width: `${item.percentage}%`,
                  backgroundColor: getColorForConfusion(
                    data.citationConfusion.find(c => c.citation === item.citation)
                      ?.confusionScore
                  ),
                }}
              />
            </div>
            <div style={styles.citationFooter}>
              <span style={styles.percentage}>{item.percentage}%</span>
              {data.citationConfusion.find(c => c.citation === item.citation)
                ?.confusionScore === 'high' && (
                <span style={styles.confusionBadge}>⚠️ May need clarification</span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div style={styles.insight}>
        <div style={styles.insightIcon}>💡</div>
        <div style={styles.insightContent}>
          <strong>Key Insight:</strong> The top 3 sections account for{' '}
          {data.topCitations
            .slice(0, 3)
            .reduce((sum, item) => sum + parseFloat(item.percentage), 0)
            .toFixed(1)}
          % of all citations. Consider creating detailed FAQs for these sections.
        </div>
      </div>
    </div>
  )
}

function getColorForConfusion(score) {
  switch (score) {
    case 'high':
      return '#f56565' // red
    case 'medium':
      return '#ed8936' // orange
    default:
      return '#48bb78' // green
  }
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
  stat: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '14px 16px',
    backgroundColor: seattleTheme.colors.sky,
    borderRadius: '12px',
    marginBottom: '20px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  statLabel: {
    fontSize: '14px',
    color: '#4a5568',
  },
  statValue: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#2d3748',
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: '16px',
  },
  citationList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  citationItem: {
    padding: '12px',
    backgroundColor: seattleTheme.colors.sky,
    borderRadius: '12px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  citationHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  citationCode: {
    fontSize: '14px',
    fontWeight: 700,
    color: seattleTheme.colors.accentBlue,
    fontFamily: '"Source Code Pro", monospace',
  },
  citationCount: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#4a5568',
  },
  citationBar: {
    width: '100%',
    height: '8px',
    backgroundColor: '#dfe8ef',
    borderRadius: '4px',
    overflow: 'hidden',
    marginBottom: '8px',
  },
  citationBarFill: {
    height: '100%',
    transition: 'width 0.3s ease',
  },
  citationFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  percentage: {
    fontSize: '12px',
    color: '#718096',
  },
  confusionBadge: {
    fontSize: '11px',
    color: seattleTheme.colors.warning,
    backgroundColor: '#FEEBC8',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  insight: {
    marginTop: '20px',
    display: 'flex',
    gap: '12px',
    padding: '16px',
    backgroundColor: seattleTheme.colors.sky,
    borderRadius: '12px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  insightIcon: {
    fontSize: '20px',
  },
  insightContent: {
    fontSize: '14px',
    color: seattleTheme.colors.slate,
    lineHeight: '1.5',
  },
}
