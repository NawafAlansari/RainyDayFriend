import { useState } from 'react'

export default function MessageInput({ onSend, disabled }) {
  const [input, setInput] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (input.trim() && !disabled) {
      onSend(input.trim())
      setInput('')
    }
  }

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Ask about building requirements..."
        style={styles.input}
        disabled={disabled}
      />
      <button type="submit" style={styles.button} disabled={disabled || !input.trim()}>
        Send
      </button>
    </form>
  )
}

const styles = {
  form: {
    display: 'flex',
    gap: '10px',
    padding: '15px',
    borderTop: '1px solid #ddd',
    backgroundColor: 'white',
  },
  input: {
    flex: 1,
    padding: '12px',
    fontSize: '15px',
    border: '1px solid #ddd',
    borderRadius: '20px',
    outline: 'none',
  },
  button: {
    padding: '12px 24px',
    fontSize: '15px',
    backgroundColor: '#0084ff',
    color: 'white',
    border: 'none',
    borderRadius: '20px',
    cursor: 'pointer',
    fontWeight: '600',
  },
}
