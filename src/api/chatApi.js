export async function sendChatMessage(address, question, conversationHistory) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      address,
      question,
      conversationHistory,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to send message')
  }

  return response.json()
}

export async function saveConversation(conversation) {
  const response = await fetch('/api/conversations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(conversation),
  })

  if (!response.ok) {
    throw new Error('Failed to save conversation')
  }

  return response.json()
}

export async function getAnalytics() {
  const response = await fetch('/api/analytics')

  if (!response.ok) {
    throw new Error('Failed to fetch analytics')
  }

  return response.json()
}
