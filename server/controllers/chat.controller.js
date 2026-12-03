
const SYSTEM_PROMPT = `You are a helpful travel assistant for StayNest, an Airbnb-style property booking platform.

You help users with:
- Travel destination recommendations
- Best time to visit places
- Property/listing suggestions based on their needs
- Local tips and travel advice
- Answering questions about bookings, check-in/check-out policies
- Budget planning for trips

StayNest has listings in categories: Beach, Mountain, City, Countryside, Luxury.
Prices range from $119 to $950 per night.

Keep responses concise, friendly and helpful. Use emojis occasionally.
Always respond in the same language the user writes in (English or Hindi/Hinglish).`

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function chat(req, res) {
  try {
    const { messages } = req.body || {}

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        message: 'messages are required'
      })
    }

    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY is missing')

      return res.status(500).json({
        message: 'AI configuration error'
      })
    }

    const history = messages.slice(-20).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{
        text: String(m.content || '').slice(0, 2000)
      }]
    }))

    while (history.length && history[0].role !== 'user') {
      history.shift()
    }

    if (!history.length) {
      return res.status(400).json({
        message: 'No user message found'
      })
    }

    const body = JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }]
      },
      contents: history,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024
      }
    })

    const models = (
      process.env.GEMINI_MODELS ||
      'gemini-3.8-flash,gemini-3.5-flash-lite'
    )
      .split(',')
      .map(m => m.trim())
      .filter(Boolean)

    let data = null

    for (let i = 0; i < models.length; i++) {
      const model = models[i]

      // Primary model: maximum 2 attempts.
      // Fallback models: 1 attempt each.
      const maxAttempts = i === 0 ? 2 : 1

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': process.env.GEMINI_API_KEY
              },
              body,
              signal: AbortSignal.timeout(25000)
            }
          )

          const json = await response.json()

          if (response.ok) {
            data = json
            console.log(`Gemini success: ${model}`)
            break
          }

          const status = response.status

          console.error(
            `Gemini error [${model}]:`,
            status,
            json.error?.message
          )

          // Retry only temporary errors.
          const retryable = [408, 429, 500, 503, 504].includes(status)

          if (!retryable) {
            break
          }

          if (attempt < maxAttempts) {
            const delay = 1000 * Math.pow(2, attempt - 1)
            const jitter = Math.floor(Math.random() * 500)

            await sleep(delay + jitter)
          }

        } catch (error) {
          console.error(`Gemini request failed [${model}]:`, error.message)

          if (attempt < maxAttempts) {
            await sleep(1000 + Math.floor(Math.random() * 500))
          }
        }
      }

      if (data) break
    }

    if (!data) {
      return res.status(503).json({
        message: 'AI is temporarily unavailable. Please try again shortly.'
      })
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || '')
      .join('')

    if (!reply) {
      console.error('Gemini returned an empty response')

      return res.status(502).json({
        message: 'AI could not generate a response.'
      })
    }

    return res.json({ reply })

  } catch (error) {
    console.error('Chat controller error:', error)

    return res.status(500).json({
      message: 'Something went wrong. Please try again.'
    })
  }
}

module.exports = { chat }
