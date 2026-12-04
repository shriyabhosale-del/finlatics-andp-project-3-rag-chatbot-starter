const crypto = require('crypto');
const db = require('../db');
const { chunkText, sanitizeText } = require('../chunker');
const { embed } = require('../embedder');

function hashContent(content) { return crypto.createHash('sha256').update(content).digest('hex'); }

async function ingestDocument({ userId, name, type, text, pageCount = null, fileUrl = null }) {
  name = sanitizeText(name).slice(0, 200);
  text = sanitizeText(text);
  if (!name) throw new Error('Document name is required');
  if (!text || text.length < 20) throw new Error('No usable text was extracted from this document');

  const hash = hashContent(`${name}\n${text}`);
  const duplicate = await db.query('SELECT id,status,error FROM documents WHERE user_id=$1 AND content_hash=$2', [userId, hash]);
  if (duplicate.rows[0]?.status === 'ready') {
    return { duplicate: true, document: duplicate.rows[0] };
  }
  if (duplicate.rows[0]?.status === 'failed') {
    await db.query('DELETE FROM documents WHERE id=$1 AND user_id=$2', [duplicate.rows[0].id, userId]);
  }

  const documentId = crypto.randomUUID();
  await db.query(`INSERT INTO documents(id,user_id,name,type,status,error,content_hash,file_url,page_count)
                  VALUES($1,$2,$3,$4,'processing',NULL,$5,$6,$7)`, [documentId, userId, name, type, hash, fileUrl, pageCount]);

  try {
    const chunks = chunkText(text);
    if (!chunks.length) throw new Error('No usable text could be chunked');
    const maxChunks = Number(process.env.MAX_DOCUMENT_CHUNKS || 1000);
    if (chunks.length > maxChunks) throw new Error(`Document exceeds the ${maxChunks}-chunk processing limit`);
    console.info('[RAG] document ingestion', { type, pageCount, chunkCount: chunks.length });
    const vectors = await embed(chunks.map((chunk) => chunk.text));

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      const chunkId = crypto.randomUUID();
      await db.query(`INSERT INTO document_chunks(id,document_id,user_id,text,embedding,page_number,chunk_index,metadata)
                      VALUES($1,$2,$3,$4,$5::vector,$6,$7,$8::jsonb)`, [
        chunkId, documentId, userId, chunk.text, `[${vectors[i].join(',')}]`, chunk.pageNumber,
        chunk.chunkIndex, JSON.stringify({ sourceName: name, pageNumber: chunk.pageNumber })
      ]);
    }
    await db.query("UPDATE documents SET status='ready' WHERE id=$1", [documentId]);
    return { duplicate: false, document: { id: documentId, name, type, status: 'ready', pageCount } };
  } catch (error) {
    await db.query("UPDATE documents SET status='failed', error=$2 WHERE id=$1", [documentId, error.message?.slice(0, 500)]);
    throw error;
  }
}

async function listDocuments(userId) {
  const result = await db.query(`SELECT id,name,type,status,error,page_count,page_count AS "pageCount",
    uploaded_at AS "uploadedAt", (SELECT COUNT(*)::int FROM document_chunks c WHERE c.document_id=documents.id) AS "chunkCount"
    FROM documents WHERE user_id=$1 ORDER BY uploaded_at DESC`, [userId]);
  return result.rows;
}

async function deleteDocument(userId, documentId) {
  const result = await db.query('DELETE FROM documents WHERE id=$1 AND user_id=$2 RETURNING id', [documentId, userId]);
  return result.rowCount === 1;
}

module.exports = { ingestDocument, listDocuments, deleteDocument, hashContent };
