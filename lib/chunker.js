const { getEncoding } = require('js-tiktoken');

function sanitizeText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/\r/g, '')
    .replace(/^[\s\uFEFF]+|[\s\uFEFF]+$/g, '')
    .normalize('NFKC');
}

// Demo chunker module
function splitPages(text) {
  const cleanText = sanitizeText(text);
  const pages = cleanText.split(/\f+/);
  return pages.length > 1
    ? pages.map((value, index) => ({ text: sanitizeText(value), page: index + 1 }))
    : [{ text: cleanText, page: 1 }];
}

function chunkText(text, size = Number(process.env.CHUNK_SIZE_TOKENS || 500), overlap = Number(process.env.CHUNK_OVERLAP_TOKENS || 100), pageNumber = null) {
  text = sanitizeText(text);
  if (!text) return [];
  const encoding = getEncoding('cl100k_base');
  const chunks = [];

  if (pageNumber) {
    const ids = encoding.encode(text);
    for (let start = 0, index = 0; start < ids.length; start += Math.max(1, size - overlap), index += 1) {
      const window = ids.slice(start, start + size);
      const value = encoding.decode(window).trim();
      if (value) chunks.push({ text: value, pageNumber, chunkIndex: index });
      if (start + size >= ids.length) break;
    }
  } else {
    let globalIndex = 0;
    for (const page of splitPages(text)) {
      if (!page.text) continue;
      const ids = encoding.encode(page.text);
      for (let start = 0; start < ids.length; start += Math.max(1, size - overlap), globalIndex += 1) {
        const value = encoding.decode(ids.slice(start, start + size)).trim();
        if (value) chunks.push({ text: value, pageNumber: page.page, chunkIndex: globalIndex });
        if (start + size >= ids.length) break;
      }
    }
  }
  return chunks;
}

module.exports = { chunkText, splitPages, sanitizeText };
