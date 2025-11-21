import express from 'express'
import { spawn } from 'child_process'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import OpenAI from 'openai'

dotenv.config()

const router = express.Router()
const __dirname = path.dirname(fileURLToPath(import.meta.url))

const KING_COUNTY_PARCEL_SERVICE = 'https://gisdata.kingcounty.gov/arcgis/rest/services/OpenDataPortal/property__parcel_address_area/MapServer/1722'
const OPENAI_API_KEY = process.env.OPENAI_API_KEY

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY
})

// Tool definitions for Groq
const TOOLS = [
  {
    type: "function",
    function: {
      name: "ask_clarifying_questions",
      description: "Ask the user clarifying questions to better understand their project requirements before providing advice",
      parameters: {
        type: "object",
        properties: {
          questions: {
            type: "array",
            items: { type: "string" },
            description: "List of specific questions to ask the user"
          },
          reasoning: {
            type: "string",
            description: "Why these questions are needed"
          }
        },
        required: ["questions"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_smc_code",
      description: "Search Seattle Municipal Code for specific regulations, requirements, and legal text using semantic search",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Detailed search query for SMC sections (e.g., 'detached ADU setback requirements for single family zones')"
          },
          title_number: {
            type: "number",
            enum: [22, 23, 25],
            description: "Optional SMC title number: 22 (Building Code), 23 (Land Use), 25 (Environmental Protection)"
          },
          reasoning: {
            type: "string",
            description: "Why this search is needed to answer the user's question"
          }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "calculate_lot_metrics",
      description: "Calculate property metrics like lot coverage, setback distances, and buildable area based on property data and zoning rules",
      parameters: {
        type: "object",
        properties: {
          metrics: {
            type: "array",
            items: { type: "string" },
            enum: ["lot_coverage", "setbacks", "buildable_area", "height_limits"],
            description: "Which metrics to calculate"
          }
        },
        required: ["metrics"]
      }
    }
  }
]

// POST - Send a chat message with intelligent agent (streaming)
router.post('/', async (req, res) => {
  try {
    const { address, question, conversationHistory } = req.body

    // Set up Server-Sent Events
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')

    // Fetch property data from King County
    const propertyData = await fetchPropertyData(address)

    // Send property data first
    res.write(`data: ${JSON.stringify({ type: 'property', data: propertyData })}\n\n`)

    // Use intelligent agent with tool calling and streaming
    await intelligentAgentWithToolsStreaming(
      address,
      question,
      propertyData,
      conversationHistory,
      res
    )

    res.end()
  } catch (error) {
    console.error('Error in chat:', error)
    res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`)
    res.end()
  }
})

// Main intelligent agent function with streaming
async function intelligentAgentWithToolsStreaming(address, question, propertyData, conversationHistory, res) {
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY not configured')
  }

  // Build conversation context
  const messages = buildConversationMessages(address, question, propertyData, conversationHistory)

  // Track tool calls and citations for UI
  const allCitations = []
  let iterationCount = 0
  const MAX_ITERATIONS = 5

  // Call OpenAI with tool calling enabled
  while (iterationCount < MAX_ITERATIONS) {
    iterationCount++

    const stream = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages,
      tools: TOOLS,
      tool_choice: 'auto',
      temperature: 0.2,
      stream: true,
    })

    let fullContent = ''
    let toolCalls = []
    let currentToolCall = null

    // Process the stream
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta

      // Handle content streaming
      if (delta?.content) {
        fullContent += delta.content
        res.write(`data: ${JSON.stringify({ type: 'content', content: delta.content })}\n\n`)
      }

      // Handle tool calls
      if (delta?.tool_calls) {
        for (const toolCallDelta of delta.tool_calls) {
          if (toolCallDelta.index !== undefined) {
            if (!toolCalls[toolCallDelta.index]) {
              toolCalls[toolCallDelta.index] = {
                id: toolCallDelta.id || '',
                type: 'function',
                function: { name: '', arguments: '' }
              }
              currentToolCall = toolCalls[toolCallDelta.index]
            } else {
              currentToolCall = toolCalls[toolCallDelta.index]
            }

            if (toolCallDelta.function?.name) {
              currentToolCall.function.name = toolCallDelta.function.name
            }
            if (toolCallDelta.function?.arguments) {
              currentToolCall.function.arguments += toolCallDelta.function.arguments
            }
          }
        }
      }
    }

    // If no tool calls, we're done
    if (toolCalls.length === 0) {
      // Extract citations from final content
      const citations = extractCitationsFromContent(fullContent, allCitations)
      res.write(`data: ${JSON.stringify({ type: 'citations', citations })}\n\n`)
      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
      return
    }

    // Execute tool calls
    console.log(`🔧 Agent iteration ${iterationCount}, tools:`, toolCalls.map(tc => tc.function.name))
    res.write(`data: ${JSON.stringify({ type: 'tools', tools: toolCalls.map(tc => ({ name: tc.function.name })) })}\n\n`)

    // Add assistant message with tool calls
    messages.push({
      role: 'assistant',
      content: fullContent || null,
      tool_calls: toolCalls
    })

    // Execute each tool
    for (const toolCall of toolCalls) {
      const toolName = toolCall.function.name
      const toolArgs = JSON.parse(toolCall.function.arguments)

      try {
        const toolResult = await executeTool(toolName, toolArgs, propertyData)

        // Track citations from search results
        if (toolResult.chunks) {
          toolResult.chunks.forEach(chunk => {
            if (chunk.citation && !allCitations.find(c => c.citation === chunk.citation)) {
              allCitations.push({
                citation: chunk.citation,
                content: chunk.content,
                title: chunk.title,
                relevance: chunk.score,
                searchTerms: [toolArgs.query]
              })
            }
          })
        }

        // Add tool result to messages
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          name: toolName,
          content: JSON.stringify(toolResult)
        })
      } catch (error) {
        console.error(`Error executing tool ${toolName}:`, error)
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          name: toolName,
          content: JSON.stringify({ error: error.message })
        })
      }
    }
  }

  // Max iterations reached
  res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
}

// Extract citations helper
function extractCitationsFromContent(content, allCitations) {
  const citations = allCitations.map(c => ({
    citation: c.citation,
    content: c.content,
    title: c.title,
    relevance: c.relevance,
    searchTerms: c.searchTerms
  }))
  return citations
}

// Build conversation messages for OpenAI
function buildConversationMessages(address, question, propertyData, conversationHistory) {
  const propertyContextText = propertyData
    ? `PROPERTY INFORMATION (already retrieved from King County GIS):
Address: ${propertyData.address}
Parcel Number: ${propertyData.parcelNumber}
Lot Size: ${propertyData.lotSizeSqFt.toLocaleString()} sq ft (${propertyData.lotSizeAcres?.toFixed(2)} acres)
Zoning: ${propertyData.zoneClassification}
Property Type: ${propertyData.propertyType}
Jurisdiction: ${propertyData.jurisdiction}

IMPORTANT: This property data is ALREADY AVAILABLE. Do NOT ask the user for information that is shown above (zoning, lot size, address, etc.).`
    : 'Property data not available from King County GIS.'

  const systemPrompt = `You are an intelligent assistant helping Seattle residents understand building codes and regulations.

${propertyContextText}

Your approach:
1. Use the property data above - it's already been fetched from King County GIS
2. If the user's question is vague about their PROJECT (not property details), use ask_clarifying_questions to understand what they want to build
3. When you need specific SMC regulations, use the search_smc_code tool to retrieve relevant code sections
4. When you need to calculate metrics (lot coverage, setbacks), use the calculate_lot_metrics tool
5. Always ground your answers in actual SMC text when available
6. Be conversational, helpful, and accurate
7. Cite SMC sections when referencing code requirements

Available tools:
- ask_clarifying_questions: Ask about PROJECT details (attached/detached ADU, size, etc.) - NOT property info you already have
- search_smc_code: Retrieve relevant SMC sections via semantic search
- calculate_lot_metrics: Calculate property-specific metrics

DO NOT ask for information you already have (zoning, lot size, address). Focus on understanding what the user wants to BUILD or DO.`

  const messages = [{ role: 'system', content: systemPrompt }]

  // Add conversation history
  if (conversationHistory && conversationHistory.length > 0) {
    conversationHistory.forEach(msg => {
      messages.push({
        role: msg.role,
        content: msg.content
      })
    })
  }

  // Add current question
  messages.push({
    role: 'user',
    content: question
  })

  return messages
}

// Removed old Groq function - now using OpenAI with streaming

// Execute a tool
async function executeTool(toolName, toolArgs, propertyData) {
  switch (toolName) {
    case 'ask_clarifying_questions':
      return {
        questions: toolArgs.questions,
        reasoning: toolArgs.reasoning
      }

    case 'search_smc_code':
      return await searchSMCCode(toolArgs.query, toolArgs.title_number)

    case 'calculate_lot_metrics':
      return calculateLotMetrics(toolArgs.metrics, propertyData)

    default:
      throw new Error(`Unknown tool: ${toolName}`)
  }
}

// Search SMC using Python RAG bridge
async function searchSMCCode(query, titleNumber = null) {
  return new Promise((resolve, reject) => {
    const ragBridgePath = path.join(__dirname, '../rag_bridge.py')

    const input = JSON.stringify({
      query,
      top_k: 5,
      title_number: titleNumber
    })

    const python = spawn('python3', [ragBridgePath, input])

    let output = ''
    let errorOutput = ''

    python.stdout.on('data', (data) => {
      output += data.toString()
    })

    python.stderr.on('data', (data) => {
      errorOutput += data.toString()
    })

    python.on('close', (code) => {
      if (code === 0) {
        try {
          const result = JSON.parse(output)
          resolve(result)
        } catch (err) {
          reject(new Error(`Failed to parse RAG output: ${err.message}`))
        }
      } else {
        reject(new Error(errorOutput || `RAG script failed with code ${code}`))
      }
    })

    python.on('error', (err) => {
      reject(new Error(`Failed to spawn Python process: ${err.message}`))
    })
  })
}

// Calculate lot metrics
function calculateLotMetrics(metrics, propertyData) {
  if (!propertyData) {
    return { error: 'Property data not available' }
  }

  const results = {}

  if (metrics.includes('lot_coverage')) {
    const maxPercent = propertyData.zoneClassification === 'LR1' ? 60 : 35
    const maxSqFt = Math.floor(propertyData.lotSizeSqFt * (maxPercent / 100))
    results.lot_coverage = {
      max_percent: maxPercent,
      max_square_feet: maxSqFt,
      lot_size: propertyData.lotSizeSqFt
    }
  }

  if (metrics.includes('setbacks')) {
    const zone = propertyData.zoneClassification === 'LR1' ? 'LR1' : 'SF 5000'
    results.setbacks = zone === 'LR1'
      ? { front: 10, side: 5, rear: 15, code: 'SMC 23.45.514' }
      : { front: 20, side: 5, rear: 25, code: 'SMC 23.44.014' }
  }

  if (metrics.includes('buildable_area')) {
    // Simplified calculation
    results.buildable_area = {
      note: 'Requires detailed site plan analysis',
      approximate_sqft: Math.floor(propertyData.lotSizeSqFt * 0.6)
    }
  }

  return results
}

// Fetch property data from King County GIS
async function fetchPropertyData(address) {
  try {
    const normalized = normalizeAddress(address)

    const whereClause = `UPPER(CTYNAME) = 'SEATTLE' AND UPPER(ADDR_FULL) LIKE '${normalized}%'`
    const params = new URLSearchParams({
      where: whereClause,
      outFields: '*',
      f: 'json',
      returnGeometry: 'false',
      resultRecordCount: '5',
    })

    const response = await fetch(`${KING_COUNTY_PARCEL_SERVICE}/query?${params.toString()}`)
    const data = await response.json()

    if (!data.features || data.features.length === 0) {
      console.log(`⚠️  No property data found for "${address}" in King County GIS. Using mock data for demo.`)
      // Return mock data for demo purposes when address doesn't exist
      return generateMockPropertyData(address)
    }

    const parcel = data.features[0].attributes
    const acres = Number(parcel.KCA_ACRES) || 0
    const sqft = Number(parcel.LOTSQFT) || (acres * 43560)

    return {
      address: parcel.ADDR_FULL || address,
      parcelNumber: parcel.PIN || 'Unknown',
      lotSizeSqFt: Math.round(sqft),
      lotSizeAcres: acres,
      zoneClassification: parcel.KCA_ZONING || 'SF 5000',
      propertyType: parcel.PREUSE_DESC || 'Residential',
      jurisdiction: parcel.CTYNAME || 'SEATTLE',
    }
  } catch (error) {
    console.error('Error fetching property data:', error)
    return generateMockPropertyData(address)
  }
}

// Generate mock property data for demo addresses
function generateMockPropertyData(address) {
  // Determine zoning based on neighborhood patterns
  let zoning = 'SF 5000'
  if (address.includes('Capitol Hill') || address.includes('Pike') || address.includes('Broadway')) {
    zoning = 'LR1'
  } else if (address.includes('Ballard') || address.includes('Fremont')) {
    zoning = 'SF 5000'
  } else if (address.includes('Queen Anne') || address.includes('Wallingford')) {
    zoning = 'LR2'
  }

  // Random but realistic lot size for Seattle
  const lotSizes = [4000, 4500, 5000, 5500, 6000, 7000, 8000]
  const lotSqFt = lotSizes[Math.floor(Math.random() * lotSizes.length)]

  return {
    address: address,
    parcelNumber: `DEMO-${Math.floor(Math.random() * 1000000)}`,
    lotSizeSqFt: lotSqFt,
    lotSizeAcres: lotSqFt / 43560,
    zoneClassification: zoning,
    propertyType: 'Single Family Residential',
    jurisdiction: 'SEATTLE',
  }
}

// Removed old extractCitations - now handled in streaming function

// Normalize address for searching
function normalizeAddress(addr) {
  return addr
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/,.*$/, '')
    .replace(/SEATTLE.*$/i, '')
    .replace(/WA.*$/i, '')
    .replace(/\d{5}.*$/, '')
    .replace(/\bSTREET\b/g, 'ST')
    .replace(/\bAVENUE\b/g, 'AVE')
    .replace(/\bNORTH\b/g, 'N')
    .replace(/\bSOUTH\b/g, 'S')
    .replace(/\bEAST\b/g, 'E')
    .replace(/\bWEST\b/g, 'W')
    .trim()
}

export default router
