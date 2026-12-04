import formidable from 'formidable';
import fs from 'fs';
import { getAuthContext } from '../../lib/auth';
import { parsePdf } from '../../lib/pdfParser';
import { ingestDocument } from '../../lib/services/documentService';

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'POST required' } });
  try {
    const auth = await getAuthContext(req, res);
    const form = formidable({ multiples: true, maxFileSize: Number(process.env.MAX_UPLOAD_BYTES || 20971520), keepExtensions: false });
    const [fields, files] = await form.parse(req);
    const rawFiles = Object.values(files).flat();
    if (!rawFiles.length) return res.status(400).json({ ok: false, error: { code: 'EMPTY_UPLOAD', message: 'At least one PDF is required' } });

    const maxFiles = Number(process.env.MAX_PDF_FILES || 10);
    const maxBytes = Number(process.env.MAX_UPLOAD_BYTES || 20971520);
    const maxPages = Number(process.env.MAX_PDF_PAGES || 500);
    if (rawFiles.length > maxFiles) {
      return res.status(400).json({ ok: false, error: { code: 'TOO_MANY_FILES', message: `Maximum ${maxFiles} PDF files per upload` } });
    }

    const uploaded = [];
    for (const file of rawFiles) {
      if (file.size > maxBytes) {
        uploaded.push({ name: file.originalFilename, status: 'failed', error: `PDF exceeds the ${Math.floor(maxBytes / 1048576)} MB upload limit` });
        continue;
      }
      if (file.mimetype !== 'application/pdf' || !file.originalFilename?.toLowerCase().endsWith('.pdf')) {
        uploaded.push({ name: file.originalFilename, status: 'failed', error: 'Only PDF files are supported' });
        continue;
      }
      const buffer = await fs.promises.readFile(file.filepath);
      const parsed = await parsePdf(buffer);
      if (parsed.pageCount > maxPages) {
        uploaded.push({ name: file.originalFilename, status: 'failed', error: `PDF exceeds the ${maxPages}-page limit` });
        continue;
      }
      if (!parsed.ok) {
        uploaded.push({ name: file.originalFilename, status: 'failed', error: parsed.error });
        continue;
      }
      try {
        const result = await ingestDocument({ userId: auth.userId, name: file.originalFilename, type: 'pdf', text: parsed.text, pageCount: parsed.pageCount });
        uploaded.push({ ...result.document, duplicate: result.duplicate });
      } catch (error) {
        uploaded.push({ name: file.originalFilename, status: 'failed', error: error.message });
      }
    }
    return res.status(200).json({ ok: true, data: uploaded });
  } catch (error) {
    const status = error.message === 'UNAUTHORIZED' ? 401 : 400;
    return res.status(status).json({ ok: false, error: { code: status === 401 ? 'UNAUTHORIZED' : 'UPLOAD_FAILED', message: status === 401 ? 'Authentication required' : error.message } });
  }
}
