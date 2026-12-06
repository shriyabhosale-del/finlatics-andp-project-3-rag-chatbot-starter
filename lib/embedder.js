const Groq = require('groq-sdk');
const crypto = require('crypto');
const db = require('./db');

let localExtractor;
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function chunkHash(text, provider, model) {
  return crypto.createHash('sha256').update(`${provider}:${model}:${text}`).digest('hex');
}

async function readEmbeddingCache(texts, provider, model) {
  if (!texts.length) return new Map();
  const hashes = texts.map((text) => chunkHash(text, provider, model));
  const result = await db.query(
    'SELECT text_hash, embedding FROM embedding_cache WHERE text_hash = ANY($1::text[])',
    [hashes]
  );
  const map = new Map();
  for (const row of result.rows) map.set(row.text_hash, row.embedding);
  return map;
}

async function writeEmbeddingCache(text, provider, model, vector) {
  const hash = chunkHash(text, provider, model);
  await db.query(`INSERT INTO embedding_cache(text_hash,provider,model,dimension,embedding)
                  VALUES($1,$2,$3,$4,$5::vector)
                  ON CONFLICT(text_hash) DO UPDATE SET embedding=EXCLUDED.embedding, updated_at=NOW()`,
    [hash, provider, model, vector.length, `[${vector.join(',')}]`]);
}

async function getLocalExtractor() {
  if (!localExtractor) {
    const { pipeline } = await import('@xenova/transformers');
    localExtractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  }
  return localExtractor;
}

async function embedWithLocal(texts) {
  const model = 'Xenova/all-MiniLM-L6-v2';
  const cache = await readEmbeddingCache(texts, 'local', model);
  const output = new Array(texts.length);
  const uncachedIndexes = [];
  const uncachedTexts = [];

  for (let index = 0; index < texts.length; index += 1) {
    const text = texts[index];
    const hash = chunkHash(text, 'local', model);
    const cached = cache.get(hash);
    if (cached) {
      output[index] = Array.isArray(cached)
        ? cached
        : String(cached).replace(/^\[|\]$/g, '').split(',').map(Number);
    } else {
      uncachedIndexes.push(index);
      uncachedTexts.push(text);
    }
  }

  if (uncachedTexts.length) {
    const extractor = await getLocalExtractor();
    const result = await extractor(uncachedTexts, { pooling: 'mean', normalize: true });
    const nested = typeof result.tolist === 'function' ? result.tolist() : null;

    for (let i = 0; i < uncachedTexts.length; i += 1) {
      const vector = nested
        ? nested[i]
        : uncachedTexts.length === 1
          ? Array.from(result.data)
          : Array.from(result[i]?.data || []);

      if (vector.length !== 384) {
        throw new Error(`Local embedding returned ${vector.length} dimensions; expected 384`);
      }

      output[uncachedIndexes[i]] = vector;
    }

    await Promise.all(uncachedTexts.map((text, i) =>
      writeEmbeddingCache(text, 'local', model, output[uncachedIndexes[i]])
    ));
  }

  return output;
}

async function embed(texts, options = {}) {
  const input = Array.isArray(texts) ? texts : [texts];
  if (!input.length) return [];

  const provider = (process.env.EMBEDDING_PROVIDER || 'groq').toLowerCase();
  const model = process.env.GROQ_EMBEDDING_MODEL || 'nomic-embed-text-v1_5';
  const batchSize = options.batchSize || 50;
  const output = [];

  if (provider === 'local') return Array.isArray(texts)
    ? embedWithLocal(input)
    : (await embedWithLocal(input))[0];

  if (!process.env.GROQ_API_KEY) throw new Error('GROQ_API_KEY is not configured');
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

  for (let start = 0; start < input.length; start += batchSize) {
    const batch = input.slice(start, start + batchSize);
    let lastError;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        const result = await groq.embeddings.create({ model, input: batch, encoding_format: 'float' });
        const vectors = result.data.sort((a, b) => a.index - b.index).map((item) =>
          Array.isArray(item.embedding) ? item.embedding : null
        );
        if (vectors.some((vector) => !vector)) throw new Error(`Groq embedding model ${model} returned an invalid vector`);
        output.push(...vectors);
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        if (error?.status === 404 || error?.code === 'model_not_found') {
          console.warn('[EMBEDDINGS] Groq embedding model unavailable; using local fallback');
          return Array.isArray(texts)
            ? embedWithLocal(input)
            : (await embedWithLocal(input))[0];
        }
        if (attempt < 3) await sleep(250 * 2 ** attempt);
      }
    }
    if (lastError) throw lastError;
  }

  return Array.isArray(texts) ? output : output[0];
}

module.exports = { embed };
