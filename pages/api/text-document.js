import { getAuthContext } from '../../lib/auth';
import { textDocumentSchema } from '../../lib/validation';
import { ingestDocument } from '../../lib/services/documentService';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok:false, error:{ code:'METHOD_NOT_ALLOWED', message:'POST required' } });
  try {
    const auth = await getAuthContext(req, res);
    const input = textDocumentSchema.parse(req.body);
    const result = await ingestDocument({ userId: auth.userId, name: input.name, type: 'text', text: input.text, pageCount: null });
    return res.status(result.duplicate ? 200 : 201).json({ ok:true, data:{ ...result.document, duplicate:result.duplicate } });
  } catch (error) {
    if (error.message === 'UNAUTHORIZED') return res.status(401).json({ ok:false, error:{ code:'UNAUTHORIZED', message:'Authentication required' } });
    return res.status(error.errors ? 400 : 500).json({ ok:false, error:{ code:error.errors ? 'VALIDATION_ERROR':'INGESTION_FAILED', message:error.errors?.[0]?.message || error.message } });
  }
}
