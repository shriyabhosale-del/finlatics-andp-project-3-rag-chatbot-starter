import db from '../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'GET required' } });
  }

  const configuration = {
    database: Boolean(process.env.DATABASE_URL),
    nextAuthSecret: Boolean(process.env.NEXTAUTH_SECRET),
    groqApiKey: Boolean(process.env.GROQ_API_KEY),
    embeddingProvider: process.env.EMBEDDING_PROVIDER || 'groq'
  };

  try {
    await db.query('SELECT 1');
    return res.status(200).json({ ok: true, data: { ...configuration, databaseConnected: true } });
  } catch (error) {
    return res.status(503).json({
      ok: false,
      data: { ...configuration, databaseConnected: false },
      error: { code: 'DATABASE_UNAVAILABLE', message: 'PostgreSQL connection failed' }
    });
  }
}
