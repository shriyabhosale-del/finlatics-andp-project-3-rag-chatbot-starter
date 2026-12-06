const { embed } = require('../embedder');
const { search } = require('../vectorSearch');
const { buildCitations, SYSTEM_PROMPT } = require('../citations');
const db = require('../db');
const { estimateTokens, limitContextChunks } = require('../contextWindow');

async function resolveRetrievalQuestion(question, history) {
  const recent = history.slice(-6).map((m) => `${m.role}: ${m.content}`).join('\n');
  if (!/\b(it|that|this|second|previous|first|those|these)\b/i.test(question) || !recent) return question;
  return `${question}\nContext from recent conversation:\n${recent}`;
}

async function retrieveContext({ question, history, userId, documentIds, topK, threshold }) {
  const resolved = await resolveRetrievalQuestion(question, history);
  const overviewIntent = /summar(y|ize)|overview|first (line|text|sentence)|beginning of (the )?(pdf|document)/i.test(question);

  if (overviewIntent) {
    const limit = /first (line|text|sentence)|beginning/i.test(question) ? 5 : 30;
    const params = [userId, limit];
    let documentClause = '';
    if (documentIds.length) {
      documentClause = 'AND c.document_id = ANY($3::text[])';
      params.push(documentIds);
    }

    const chunksPerDocument = 6;
    const ordered = await db.query(`
      WITH ranked AS (
        SELECT c.id, c.document_id, c.text, c.page_number, c.chunk_index, c.metadata,
               d.name AS document_name, 1 AS similarity,
               ROW_NUMBER() OVER (PARTITION BY c.document_id ORDER BY c.chunk_index) AS document_rank
        FROM document_chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE c.user_id = $1
          AND d.user_id = $1
          AND d.status = 'ready'
          ${documentClause}
      )
      SELECT id, document_id, text, page_number, chunk_index, metadata, document_name, similarity
      FROM ranked
      WHERE document_rank <= ${chunksPerDocument}
      ORDER BY document_rank, document_id, chunk_index
      LIMIT $2
    `, params);

    if (ordered.rows.length) {
      const { sources, map } = buildCitations(ordered.rows);
      return { resolvedQuestion: resolved, chunks: ordered.rows, sources, map };
    }
  }

  const embedding = await embed(resolved);
  const chunks = await search(embedding, { userId, documentIds, topK, threshold });
  const { sources, map } = buildCitations(chunks);
  return { resolvedQuestion: resolved, chunks, sources, map };
}

function buildMessages({ question, history, chunks }) {
  const summaryIntent = /summar(y|ize)|overview|main (points|ideas|conclusions)/i.test(question);
  const contextChunkLimit = summaryIntent
    ? Number(process.env.RAG_SUMMARY_CONTEXT_CHUNKS || 30)
    : Number(process.env.RAG_CONTEXT_CHUNKS || 5);
  const maxContextTokens = Number(process.env.RAG_CONTEXT_MAX_TOKENS || 6000);
  let cappedChunks = limitContextChunks(chunks, contextChunkLimit);

  while (cappedChunks.length && estimateTokens(cappedChunks.map((chunk) => chunk.text).join('\n\n')) > maxContextTokens) {
    cappedChunks = cappedChunks.slice(0, -1);
  }

  const context = cappedChunks.length
    ? cappedChunks.map((chunk, index) => {
        const citation = buildCitations(cappedChunks).sources.find((source) =>
          source.documentId === chunk.document_id && source.page === chunk.page_number)?.id;
        return `[${citation}] Document: ${chunk.document_name}, Page: ${chunk.page_number || 1}\n${chunk.text}`;
      }).join('\n\n')
    : 'No relevant information was retrieved from the selected documents.';

  console.info('[RAG] context', {
    chunkCount: cappedChunks.length,
    estimatedContextTokens: estimateTokens(context)
  });

  const messages = [{ role: 'system', content: SYSTEM_PROMPT }];
  for (const item of history.slice(-Number(process.env.CONVERSATION_HISTORY_WINDOW || 12))) {
    messages.push({ role: item.role, content: item.content.slice(0, 4000) });
  }
  messages.push({ role: 'system', content: `RETRIEVED DOCUMENT CONTEXT (numbered for citations):\n${context}\nEvery citation must use this evidence only. If evidence is absent, say it was not found.` });
  messages.push({ role: 'user', content: question });
  return messages;
}

module.exports = { retrieveContext, buildMessages, resolveRetrievalQuestion };
