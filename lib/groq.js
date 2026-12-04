const Groq = require('groq-sdk');

async function streamGroq({ messages, abortSignal }) {
  if (!process.env.GROQ_API_KEY) throw new Error('GROQ_API_KEY is not configured');
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return groq.chat.completions.create({
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
    messages,
    temperature: 0.2,
    max_tokens: 1800,
    stream: true
  }, { signal: abortSignal });
}

module.exports = { streamGroq };
