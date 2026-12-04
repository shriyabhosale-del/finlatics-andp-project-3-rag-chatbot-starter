import { getAuthContext } from '../../lib/auth';
import { listDocuments, deleteDocument } from '../../lib/services/documentService';

export default async function handler(req, res) {
  try {
    const auth = await getAuthContext(req, res);
    if (req.method === 'GET') return res.status(200).json({ ok:true, data:await listDocuments(auth.userId) });
    if (req.method === 'DELETE') {
      const documentId = req.query.id;
      if (!documentId) return res.status(400).json({ ok:false, error:{ code:'VALIDATION_ERROR', message:'Document id is required' } });
      const deleted = await deleteDocument(auth.userId, documentId);
      return deleted ? res.status(200).json({ ok:true, data:{ id:documentId, deleted:true } }) : res.status(404).json({ ok:false, error:{ code:'NOT_FOUND', message:'Document not found' } });
    }
    return res.status(405).json({ ok:false, error:{ code:'METHOD_NOT_ALLOWED', message:'Unsupported method' } });
  } catch (error) {
    return res.status(error.message === 'UNAUTHORIZED' ? 401 : 500).json({ ok:false, error:{ code:error.message === 'UNAUTHORIZED'?'UNAUTHORIZED':'DATABASE_ERROR', message:error.message } });
  }
}
