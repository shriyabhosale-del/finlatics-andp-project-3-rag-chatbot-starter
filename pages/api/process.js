import { getAuthContext } from '../../lib/auth';
import db from '../../lib/db';

export default async function handler(req,res) {
  try {
    const auth = await getAuthContext(req,res);
    const id = req.query.id;
    if (!id) return res.status(400).json({ok:false,error:{code:'VALIDATION_ERROR',message:'Document id is required'}});
    const result = await db.query('SELECT id,name,type,status,error,page_count AS "pageCount",uploaded_at AS "uploadedAt" FROM documents WHERE id=$1 AND user_id=$2',[id,auth.userId]);
    return result.rows[0] ? res.status(200).json({ok:true,data:result.rows[0]}) : res.status(404).json({ok:false,error:{code:'NOT_FOUND',message:'Document not found'}});
  } catch(error) {
    return res.status(error.message==='UNAUTHORIZED'?401:500).json({ok:false,error:{code:error.message==='UNAUTHORIZED'?'UNAUTHORIZED':'DATABASE_ERROR',message:error.message}});
  }
}
