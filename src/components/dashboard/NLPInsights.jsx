import { seattleTheme, applyCardStyle } from '../../styles/seattleTheme'

export default function NLPInsights({ data }) {
  if (!data) return null

  const {
    questionTypes = [],
    sentimentDistribution = [],
    confusionSignals = {},
    entityHighlights = {},
    keyPhrases = [],
    conversationPatterns = [],
  } = data

  const confusionTopics = confusionSignals.topTopics || []

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <div style={styles.title}>Conversation Intelligence</div>
        <div style={styles.subtitle}>Quick NLP pulse on resident language</div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionTitle}>Question Types</div>
        {questionTypes.length === 0 && (
          <div style={styles.emptyState}>No questions classified yet.</div>
        )}
        {questionTypes.map(item => (
          <MetricRow
            key={item.type}
            label={formatLabel(item.type)}
            value={item.count}
            percentage={item.percentage}
          />
        ))}
      </div>

      <div style={styles.sectionGrid}>
        <div style={styles.sectionBox}>
          <div style={styles.sectionTitle}>Sentiment</div>
          {sentimentDistribution.map(item => (
            <div key={item.label} style={styles.sentimentRow}>
              <span style={{ textTransform: 'capitalize' }}>{item.label}</span>
              <span style={{ fontWeight: 600 }}>{item.count}</span>
            </div>
          ))}
        </div>
        <div style={styles.sectionBox}>
          <div style={styles.sectionTitle}>Confusion Signals</div>
          <div style={styles.highlightNumber}>{confusionSignals.total || 0}</div>
          <div style={styles.subtitle}>({confusionSignals.percentage || '0.0'}% of conversations)</div>
          {confusionSignals.examples?.length > 0 && (
            <ul style={styles.exampleList}>
              {confusionSignals.examples.map(example => (
                <li key={example.conversation_id}>{example.excerpt}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionTitle}>Conversation Patterns</div>
        {conversationPatterns.length ? (
          conversationPatterns.map(pattern => (
            <MetricRow
              key={pattern.pattern}
              label={formatLabel(pattern.pattern)}
              value={pattern.count}
              percentage={pattern.percentage}
            />
          ))
        ) : (
          <div style={styles.emptyState}>Waiting for more conversations.</div>
        )}
      </div>

      <div style={styles.section}>
        <div style={styles.sectionTitle}>Most Mentioned Structures</div>
        {entityHighlights.structures?.length ? (
          <div style={styles.tagRow}>
            {entityHighlights.structures.map(item => (
              <span key={item.structure} style={styles.tag}>
                {item.structure} · {item.count}
              </span>
            ))}
          </div>
        ) : (
          <div style={styles.emptyState}>No structure mentions yet.</div>
        )}
      </div>

      <div style={styles.section}>
        <div style={styles.sectionTitle}>Common Measurements</div>
        {entityHighlights.measurements?.samples?.length ? (
          <div style={styles.tagRow}>
            {entityHighlights.measurements.samples.map(sample => (
              <span key={sample} style={styles.measureTag}>{sample}</span>
            ))}
          </div>
        ) : (
          <div style={styles.emptyState}>No measurement mentions detected.</div>
        )}
      </div>

      <div style={styles.section}>
        <div style={styles.sectionTitle}>Top Key Phrases</div>
        {keyPhrases.length ? (
          <div style={styles.tagRow}>
            {keyPhrases.map(({ phrase, count }) => (
              <span key={phrase} style={styles.keyPhraseTag}>
                {phrase}
                <span style={styles.keyPhraseCount}> · {count}</span>
              </span>
            ))}
          </div>
        ) : (
          <div style={styles.emptyState}>Need more conversations to surface phrases.</div>
        )}
      </div>

      <div style={styles.section}>
        <div style={styles.sectionTitle}>Top Confusing Topics</div>
        {confusionTopics.length ? (
          confusionTopics.map(topic => (
            <div key={topic.topic} style={styles.metricRowBare}>
              <div>{formatLabel(topic.topic)}</div>
              <div style={styles.metricValue}>{topic.count}</div>
              <div style={styles.metricValueSmall}>{topic.percentage}%</div>
            </div>
          ))
        ) : (
          <div style={styles.emptyState}>No confusion hotspots detected.</div>
        )}
      </div>
    </div>
  )
}

function MetricRow({ label, value, percentage = 0 }) {
  return (
    <div style={styles.metricRow}>
      <div>{label}</div>
      <div style={styles.metricBarWrapper}>
        <div
          style={{
            ...styles.metricBar,
            width: `${percentage}%`,
          }}
        />
      </div>
      <div style={styles.metricValue}>{value}</div>
    </div>
  )
}

const styles = {
  card: applyCardStyle({ gap: '16px' }),
  header: {
    borderBottom: '1px solid #EDF2F7',
    paddingBottom: '8px',
  },
  title: {
    fontSize: '18px',
    fontWeight: 700,
    color: seattleTheme.colors.navy,
    fontFamily: seattleTheme.fonts.heading,
  },
  subtitle: {
    fontSize: '13px',
    color: seattleTheme.colors.muted,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  sectionTitle: {
    fontSize: '14px',
    fontWeight: 600,
    color: seattleTheme.colors.slate,
  },
  metricRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    color: '#2d3748',
  },
  metricRowBare: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    color: '#2d3748',
  },
  metricBarWrapper: {
    flex: 1,
    backgroundColor: '#edf2f7',
    borderRadius: '999px',
    height: '8px',
    overflow: 'hidden',
  },
  metricBar: {
    height: '100%',
    borderRadius: '999px',
    background: 'linear-gradient(90deg, #667eea, #764ba2)',
  },
  metricValue: {
    width: '32px',
    textAlign: 'right',
    fontWeight: 600,
    color: '#2d3748',
  },
  metricValueSmall: {
    width: '50px',
    textAlign: 'right',
    fontSize: '12px',
    color: '#718096',
  },
  sectionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '12px',
  },
  sectionBox: {
    border: `1px solid ${seattleTheme.colors.border}`,
    borderRadius: '12px',
    padding: '12px',
    backgroundColor: seattleTheme.colors.sky,
  },
  sentimentRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    padding: '2px 0',
  },
  highlightNumber: {
    fontSize: '28px',
    fontWeight: 700,
    color: seattleTheme.colors.warning,
  },
  exampleList: {
    fontSize: '13px',
    color: '#4a5568',
    margin: 0,
    paddingLeft: '18px',
  },
  tagRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  tag: {
    backgroundColor: seattleTheme.colors.sky,
    color: seattleTheme.colors.accentBlue,
    borderRadius: seattleTheme.radii.chip,
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 600,
  },
  measureTag: {
    backgroundColor: '#FFF8DC',
    color: seattleTheme.colors.gold,
    borderRadius: '8px',
    padding: '4px 10px',
    fontSize: '12px',
  },
  keyPhraseTag: {
    backgroundColor: '#fff',
    color: seattleTheme.colors.slate,
    borderRadius: '8px',
    padding: '6px 10px',
    fontSize: '12px',
    border: `1px solid ${seattleTheme.colors.border}`,
  },
  keyPhraseCount: {
    color: '#718096',
    fontWeight: 600,
  },
  emptyState: {
    fontSize: '13px',
    color: '#a0aec0',
  },
}

function formatLabel(label = '') {
  return label
    .split(/[_\s]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
