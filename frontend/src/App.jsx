import { useState, useEffect } from 'react'

function App() {

  const [message, setMessage] = useState('Loading...')

  useEffect(() => {
    fetch('/api/')
      .then(response => {
        if (!response.ok) {
          throw new Error('Request failed')
        }
        return response.json()
      })
      .then(data => setMessage(data.message))
      .catch(() => setMessage('Connection failed'))
  }, [])

  return (
    <div>
      <h1>Nuit de l'Info 2026</h1>
      <h2>{message}</h2>
    </div>
  )
}

export default App