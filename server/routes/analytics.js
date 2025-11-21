import express from 'express'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const router = express.Router()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_CONVERSATIONS_FILE = path.join(__dirname, '../data/conversations_500.json')
const NLP_ANALYTICS_FILE = path.join(__dirname, '../data/analytics_nlp.json')

const QUESTION_PATTERNS = [
  { type: 'eligibility', regex: /(can i|am i allowed|is it possible|do i need permission|do i need to)/i },
  { type: 'process', regex: /(how do i|what\'s the process|steps to|how can i)/i },
  { type: 'definition', regex: /(what is|what are|define|explain)/i },
  { type: 'requirements', regex: /(requirements|need to comply|setback|minimum)/i },
  { type: 'timeline', regex: /(how long|when can|timeline|deadline|turnaround)/i },
]

const SENTIMENT_LEXICON = {
  positive: ['great', 'thanks', 'helpful', 'awesome', 'appreciate', 'clear', 'good', 'excellent'],
  negative: ['confusing', 'frustrating', 'annoying', 'complicated', 'upset', 'hate', 'angry', 'difficult', 'hard', 'problem'],
}

const CONFUSION_TERMS = [
  'confusing',
  "don\'t understand",
  'not clear',
  'unclear',
  'lost',
  'explain again',
  'complicated',
  'hard to understand',
]

const STRUCTURE_KEYWORDS = {
  'ADU / DADU': ['adu', 'accessory dwelling', 'backyard cottage', 'dadu', 'mother in law'],
  Deck: ['deck', 'patio'],
  Fence: ['fence', 'fencing'],
  Garage: ['garage', 'carport'],
  Tree: ['tree', 'vegetation', 'canopy'],
  Addition: ['addition', 'expand', 'extension'],
}

const KEY_PHRASE_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'your', 'what', 'when', 'will', 'need', 'into', 'about',
  'does', 'like', 'make', 'they', 'them', 'been', 'you', 'are', 'can', 'how', 'many', 'more', 'than', 'near', 'area',
  'want', 'also', 'just', 'each', 'such', 'very', 'only', 'some', 'any', 'but', 'if', 'lot', 'size', 'set', 'per', 'permitted',
  'i', 'im', "i'm", 'ive', "i've", 'me', 'my', 'mine', 'we', 'us', 'our', 'ours', 'he', 'she', 'it', 'its', 'they', 'them', 'their', 'theirs',
  "don't", 'do', 'did', 'does', 'should', 'could', 'would', 'shall', 'may', 'might', 'must', 'too', 'because', 'so', 'if', 'on', 'in',
])

const KEY_PHRASE_MAX_LENGTH = 4

const MEASUREMENT_REGEX = /\b\d{1,3}(?:,\d{3})*(?:\.\d+)?\s?(?:square\s?feet|sqft|feet|foot|ft|inch|inches|in|stories|story|units|days|weeks)\b/gi

// GET - Analytics data from conversations
router.get('/', async (req, res) => {
  try {
    const conversationsPath = DEFAULT_CONVERSATIONS_FILE
    const data = await fs.readFile(conversationsPath, 'utf8')
    const conversations = JSON.parse(data)

    // Extract analytics
    const analytics = processConversations(conversations)
    const enrichedNlp = await readNlpAnalytics()
    if (enrichedNlp) {
      analytics.nlp = enrichedNlp
    }

    res.json(analytics)
  } catch (error) {
    console.error('Error in analytics:', error)
    res.status(500).json({ error: 'Failed to generate analytics' })
  }
})

function processConversations(conversations) {
  // 1. Geographic Distribution
  const neighborhoods = {}
  const zones = {}
  const coordinates = []

  // 2. SMC Citations
  const citations = {}
  const citationsByConversation = []

  // 3. Topics
  const topics = {}

  // 4. Property Characteristics
  const lotSizes = []
  const propertyTypes = {}

  // 5. Scenario Shapes
  const scenarioShapes = {}

  // 6. Time-based patterns
  const conversationsByDate = {}

  // 7. NLP insights
  const questionTypes = {}
  const sentimentCounts = { positive: 0, neutral: 0, negative: 0 }
  let totalUserMessages = 0
  let confusionSignals = 0
  const confusionExamples = []
  const structureCounts = {}
  const keyPhraseCounts = {}
  const measurementMentions = []
  const conversationPatterns = { single_turn: 0, multi_turn: 0, deep_dive: 0 }
  const confusionTopics = {}

  conversations.forEach(conv => {
    // Geographic data
    const neighborhood = conv.address?.parsed?.neighborhood || 'Unknown'
    neighborhoods[neighborhood] = (neighborhoods[neighborhood] || 0) + 1

    if (conv.address?.geocode) {
      coordinates.push({
        lat: conv.address.geocode.lat,
        lon: conv.address.geocode.lon,
        neighborhood,
        address: conv.address.full,
        topics: conv.extracted_topics,
      })
    }

    // Property data
    if (conv.propertyData) {
      const zone = conv.propertyData.zoneClassification
      zones[zone] = (zones[zone] || 0) + 1

      lotSizes.push({
        size: conv.propertyData.lotSizeSqFt,
        zone: zone,
        neighborhood,
      })

      const propType = conv.propertyData.propertyType
      propertyTypes[propType] = (propertyTypes[propType] || 0) + 1
    }

    // Citations
    conv.messages.forEach(msg => {
      if (msg.citations && Array.isArray(msg.citations)) {
        msg.citations.forEach(citation => {
          citations[citation] = (citations[citation] || 0) + 1
        })
      }
    })

    if (conv.retrieved_sections) {
      const convCitations = conv.retrieved_sections.map(s => s.citation)
      citationsByConversation.push({
        conversation_id: conv.conversation_id,
        citations: convCitations,
        neighborhood,
        zone: conv.propertyData?.zoneClassification,
      })
    }

    // Topics
    if (conv.extracted_topics) {
      conv.extracted_topics.forEach(topic => {
        topics[topic] = (topics[topic] || 0) + 1
      })
    }

    // Scenario shapes
    if (conv.scenario_shape) {
      scenarioShapes[conv.scenario_shape] = (scenarioShapes[conv.scenario_shape] || 0) + 1
    }

    // Time data
    const date = conv.timestamp?.split('T')[0]
    if (date) {
      conversationsByDate[date] = (conversationsByDate[date] || 0) + 1
    }

    // Conversation pattern (turn count)
    const turnCount = conv.messages?.length || 0
    if (turnCount <= 2) {
      conversationPatterns.single_turn += 1
    } else if (turnCount <= 4) {
      conversationPatterns.multi_turn += 1
    } else {
      conversationPatterns.deep_dive += 1
    }

    // NLP analysis
    const userMessages = (conv.messages || []).filter(msg => msg.role === 'user')
    if (userMessages.length > 0) {
      const firstQuestion = userMessages[0].content || ''
      const questionType = classifyQuestion(firstQuestion)
      questionTypes[questionType] = (questionTypes[questionType] || 0) + 1
    }

    let conversationConfused = false
    let confusionExcerpt = null

    userMessages.forEach(msg => {
      const text = msg.content || ''
      if (!text) return
      totalUserMessages += 1

      const sentiment = detectSentiment(text)
      sentimentCounts[sentiment] = (sentimentCounts[sentiment] || 0) + 1

      if (containsConfusion(text)) {
        conversationConfused = true
        if (!confusionExcerpt) {
          confusionExcerpt = text.length > 160 ? `${text.slice(0, 157)}...` : text
        }
      }

      trackStructures(text, structureCounts)
      trackKeyPhrases(text, keyPhraseCounts)

      const measurements = text.match(MEASUREMENT_REGEX)
      if (measurements) {
        measurements.forEach(measure => {
          const normalized = measure.replace(/,/g, '').replace(/\s+/g, ' ').trim()
          if (measurementMentions.length < 20 && !measurementMentions.includes(normalized)) {
            measurementMentions.push(normalized)
          }
        })
      }
    })

    if (conversationConfused) {
      confusionSignals += 1
      if (confusionExcerpt && confusionExamples.length < 5) {
        confusionExamples.push({
          conversation_id: conv.conversation_id,
          excerpt: confusionExcerpt,
        })
      }
      const topicsForConfusion = conv.extracted_topics?.length ? conv.extracted_topics : ['other']
      topicsForConfusion.forEach(topic => {
        confusionTopics[topic] = (confusionTopics[topic] || 0) + 1
      })
    }
  })

  // Calculate insights
  const totalConversations = conversations.length

  // Top citations
  const topCitations = Object.entries(citations)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([citation, count]) => ({
      citation,
      count,
      percentage: ((count / totalConversations) * 100).toFixed(1),
    }))

  // Top topics
  const topTopics = Object.entries(topics)
    .sort((a, b) => b[1] - a[1])
    .map(([topic, count]) => ({
      topic,
      count,
      percentage: ((count / totalConversations) * 100).toFixed(1),
    }))

  // Top neighborhoods
  const topNeighborhoods = Object.entries(neighborhoods)
    .sort((a, b) => b[1] - a[1])
    .map(([neighborhood, count]) => ({
      neighborhood,
      count,
      percentage: ((count / totalConversations) * 100).toFixed(1),
    }))

  // Zone analysis
  const zoneAnalysis = Object.entries(zones)
    .sort((a, b) => b[1] - a[1])
    .map(([zone, count]) => ({
      zone,
      count,
      percentage: ((count / totalConversations) * 100).toFixed(1),
    }))

  // Average lot size by zone
  const lotSizeByZone = {}
  lotSizes.forEach(item => {
    if (!lotSizeByZone[item.zone]) {
      lotSizeByZone[item.zone] = []
    }
    lotSizeByZone[item.zone].push(item.size)
  })

  const avgLotSizeByZone = Object.entries(lotSizeByZone).map(([zone, sizes]) => ({
    zone,
    avgSize: Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length),
    count: sizes.length,
  }))

  // Citation confusion score (citations with multiple occurrences might indicate confusion)
  const citationConfusion = topCitations.map(item => ({
    ...item,
    confusionScore: item.count > 2 ? 'high' : item.count > 1 ? 'medium' : 'low',
  }))

  // Neighborhood profiles
  const neighborhoodProfiles = Object.keys(neighborhoods).map(hood => {
    const hoodConvs = conversations.filter(
      c => c.address?.parsed?.neighborhood === hood
    )

    const hoodTopics = {}
    hoodConvs.forEach(conv => {
      conv.extracted_topics?.forEach(t => {
        hoodTopics[t] = (hoodTopics[t] || 0) + 1
      })
    })

    const topTopic = Object.entries(hoodTopics).sort((a, b) => b[1] - a[1])[0]

    const hoodLotSizes = hoodConvs
      .map(c => c.propertyData?.lotSizeSqFt)
      .filter(Boolean)
    const avgLotSize = hoodLotSizes.length
      ? Math.round(hoodLotSizes.reduce((a, b) => a + b, 0) / hoodLotSizes.length)
      : 0

    const hoodZones = {}
    hoodConvs.forEach(c => {
      if (c.propertyData?.zoneClassification) {
        hoodZones[c.propertyData.zoneClassification] =
          (hoodZones[c.propertyData.zoneClassification] || 0) + 1
      }
    })
    const dominantZone = Object.entries(hoodZones).sort((a, b) => b[1] - a[1])[0]

    return {
      neighborhood: hood,
      conversationCount: hoodConvs.length,
      topTopic: topTopic ? topTopic[0] : 'N/A',
      topicCount: topTopic ? topTopic[1] : 0,
      avgLotSize,
      dominantZone: dominantZone ? dominantZone[0] : 'N/A',
      zonePercentage: dominantZone
        ? ((dominantZone[1] / hoodConvs.length) * 100).toFixed(0)
        : 0,
    }
  })

  return {
    summary: {
      totalConversations,
      uniqueNeighborhoods: Object.keys(neighborhoods).length,
      uniqueCitations: Object.keys(citations).length,
      uniqueTopics: Object.keys(topics).length,
      avgConversationsPerDay: (
        totalConversations / Object.keys(conversationsByDate).length
      ).toFixed(1),
    },
    geographic: {
      neighborhoods: topNeighborhoods,
      zones: zoneAnalysis,
      coordinates,
    },
    citations: {
      topCitations,
      citationConfusion,
      totalUniqueCitations: Object.keys(citations).length,
    },
    topics: {
      topTopics,
      distribution: topics,
    },
    property: {
      lotSizeByZone: avgLotSizeByZone,
      propertyTypes: Object.entries(propertyTypes).map(([type, count]) => ({
        type,
        count,
      })),
    },
    scenarioShapes: Object.entries(scenarioShapes).map(([shape, count]) => ({
      shape,
      count,
      percentage: ((count / totalConversations) * 100).toFixed(1),
    })),
    neighborhoodProfiles,
    timePatterns: {
      conversationsByDate: Object.entries(conversationsByDate)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, count]) => ({ date, count })),
    },
    nlp: {
      questionTypes: formatDistribution(questionTypes, totalConversations, 'type'),
      sentimentDistribution: formatDistribution(sentimentCounts, totalUserMessages || 1, 'label'),
      confusionSignals: {
        total: confusionSignals,
        percentage: totalConversations
          ? ((confusionSignals / totalConversations) * 100).toFixed(1)
          : '0.0',
        examples: confusionExamples,
        topTopics: formatDistribution(confusionTopics, confusionSignals || 1, 'topic').slice(0, 5),
      },
      entityHighlights: {
        structures: Object.entries(structureCounts)
          .sort((a, b) => b[1] - a[1])
          .map(([structure, count]) => ({ structure, count }))
          .slice(0, 5),
        measurements: {
          totalMentions: measurementMentions.length,
          samples: measurementMentions.slice(0, 5).map(formatMeasurement),
        },
      },
      keyPhrases: Object.entries(keyPhraseCounts)
        .filter(([, count]) => count > 1)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([phrase, count]) => ({ phrase, count })),
      conversationPatterns: formatDistribution(conversationPatterns, totalConversations, 'pattern'),
    },
  }
}

async function readNlpAnalytics() {
  try {
    const payload = await fs.readFile(NLP_ANALYTICS_FILE, 'utf8')
    return JSON.parse(payload)
  } catch (error) {
    return null
  }
}

function formatMeasurement(entry = '') {
  const parts = entry.split(' ')
  const value = parts.shift()
  const unit = parts.join(' ')
  const numericValue = Number(value)
  if (!Number.isNaN(numericValue) && unit) {
    return `${numericValue.toLocaleString()} ${unit}`
  }
  return entry
}

function classifyQuestion(text = '') {
  if (!text) return 'other'
  for (const pattern of QUESTION_PATTERNS) {
    if (pattern.regex.test(text)) {
      return pattern.type
    }
  }
  return 'other'
}

function detectSentiment(text = '') {
  const lower = text.toLowerCase()
  let score = 0
  SENTIMENT_LEXICON.positive.forEach(word => {
    if (lower.includes(word)) score += 1
  })
  SENTIMENT_LEXICON.negative.forEach(word => {
    if (lower.includes(word)) score -= 1
  })
  if (score > 0) return 'positive'
  if (score < 0) return 'negative'
  return 'neutral'
}

function containsConfusion(text = '') {
  const lower = text.toLowerCase()
  return CONFUSION_TERMS.some(term => lower.includes(term))
}

function trackStructures(text = '', structureCounts = {}) {
  const lower = text.toLowerCase()
  Object.entries(STRUCTURE_KEYWORDS).forEach(([label, keywords]) => {
    if (keywords.some(keyword => lower.includes(keyword))) {
      structureCounts[label] = (structureCounts[label] || 0) + 1
    }
  })
}

function trackKeyPhrases(text = '', keyPhraseCounts = {}) {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token)

  let phrase = []
  const flushPhrase = () => {
    const filtered = phrase.filter(token => token.length > 2 && !KEY_PHRASE_STOP_WORDS.has(token))
    if (filtered.length >= 2 && filtered.length <= KEY_PHRASE_MAX_LENGTH) {
      const joined = filtered.join(' ')
      keyPhraseCounts[joined] = (keyPhraseCounts[joined] || 0) + 1
    }
    phrase = []
  }

  tokens.forEach(token => {
    if (KEY_PHRASE_STOP_WORDS.has(token)) {
      flushPhrase()
    } else {
      phrase.push(token)
      if (phrase.length >= KEY_PHRASE_MAX_LENGTH) {
        flushPhrase()
      }
    }
  })
  flushPhrase()
}

function formatDistribution(counts = {}, total = 1, keyName) {
  return Object.entries(counts).map(([key, count]) => ({
    [keyName]: key,
    count,
    percentage: total ? ((count / total) * 100).toFixed(1) : '0.0',
  }))
}

export default router
