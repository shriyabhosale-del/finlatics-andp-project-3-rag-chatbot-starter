const { getEncoding } = require('js-tiktoken');

function estimateTokens(text) {
  if (!text) return 0;
  const encoding = getEncoding('cl100k_base');
  return encoding.encode(String(text)).length;
}

function limitContextChunks(chunks, limit = Number(process.env.RAG_CONTEXT_CHUNKS || 5)) {
  if (!Array.isArray(chunks)) return [];
  return chunks.slice(0, Math.max(1, Number(limit)));
}

module.exports = { estimateTokens, limitContextChunks };
