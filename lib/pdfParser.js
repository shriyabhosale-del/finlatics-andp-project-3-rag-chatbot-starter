const pdfParse = require('pdf-parse');
const { sanitizeText } = require('./chunker');

async function parsePdf(buffer) {
  try {
    const parsed = await pdfParse(buffer);
    const text = sanitizeText(parsed.text || '');
    const pageCount = parsed.numpages || 0;
    if (!text || text.length < 100) {
      return { ok: false, error: 'Scanned or textless PDF detected. OCR is required before ingestion.', text: '', pageCount };
    }
    return { ok: true, text, pageCount, info: parsed.info || {} };
  } catch (error) {
    const message = /password/i.test(error.message || '')
      ? 'Password-protected PDFs are not supported.'
      : 'The PDF could not be parsed or may be malformed.';
    return { ok: false, error: message, text: '', pageCount: 0 };
  }
}

module.exports = { parsePdf };
