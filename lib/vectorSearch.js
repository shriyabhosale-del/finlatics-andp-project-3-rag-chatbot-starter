const db = require('./db');

async function search(queryEmbedding, { userId, documentIds = [], topK, threshold = 0.05 }) {
  const vector = `[${queryEmbedding.join(',')}]`;
  const count = Number(topK || process.env.RAG_TOP_K || 5);
  const cutoff = Number(threshold);
  const params = [vector, userId, cutoff, count];
  let documentClause = '';

  if (documentIds.length) {
    documentClause = 'AND c.document_id = ANY($5::text[])';
    params.push(documentIds);
  }

  const result = await db.query(`
    SELECT c.id, c.document_id, c.text, c.page_number, c.chunk_index, c.metadata,
           d.name AS document_name,
           1 - (c.embedding <=> $1::vector) AS similarity
    FROM document_chunks c
    JOIN documents d ON d.id = c.document_id
    WHERE c.user_id = $2
      AND d.user_id = $2
      AND d.status = 'ready'
      AND c.embedding IS NOT NULL
      AND 1 - (c.embedding <=> $1::vector) >= $3
      ${documentClause}
    ORDER BY c.embedding <=> $1::vector
    LIMIT $4
  `, params);
  return result.rows;
}

module.exports = { search };
