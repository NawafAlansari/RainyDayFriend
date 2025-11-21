import express from 'express'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const router = express.Router()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CONVERSATIONS_FILE = path.join(__dirname, '../data/conversations.json')

// POST - Save a new conversation
router.post('/', async (req, res) => {
  try {
    const conversation = req.body

    // Read existing conversations
    let conversations = []
    try {
      const data = await fs.readFile(CONVERSATIONS_FILE, 'utf8')
      conversations = JSON.parse(data)
    } catch (err) {
      // File doesn't exist yet, that's okay
      conversations = []
    }

    // Add new conversation
    conversations.push(conversation)

    // Write back to file
    await fs.writeFile(
      CONVERSATIONS_FILE,
      JSON.stringify(conversations, null, 2),
      'utf8'
    )

    res.json({
      success: true,
      id: conversation.conversation_id,
    })
  } catch (error) {
    console.error('Error saving conversation:', error)
    res.status(500).json({ error: 'Failed to save conversation' })
  }
})

// GET - Retrieve all conversations
router.get('/', async (req, res) => {
  try {
    const data = await fs.readFile(CONVERSATIONS_FILE, 'utf8')
    const conversations = JSON.parse(data)
    res.json(conversations)
  } catch (error) {
    console.error('Error reading conversations:', error)
    res.json([])
  }
})

// GET - Retrieve single conversation by ID
router.get('/:id', async (req, res) => {
  try {
    const data = await fs.readFile(CONVERSATIONS_FILE, 'utf8')
    const conversations = JSON.parse(data)
    const conversation = conversations.find(c => c.conversation_id === req.params.id)

    if (conversation) {
      res.json(conversation)
    } else {
      res.status(404).json({ error: 'Conversation not found' })
    }
  } catch (error) {
    console.error('Error reading conversation:', error)
    res.status(500).json({ error: 'Failed to read conversation' })
  }
})

export default router
