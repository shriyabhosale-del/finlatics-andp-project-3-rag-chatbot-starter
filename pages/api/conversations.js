import { getAuthContext } from '../../lib/auth';
import { createConversation,listConversations,getConversation,updateConversation,deleteConversation } from '../../lib/services/conversationService';
import { conversationSchema } from '../../lib/validation';

export default async function handler(req,res) {
  try {
    const auth = await getAuthContext(req,res);
    if (req.method === 'GET') {
      if (req.query.id) {
        const conversation = await getConversation(auth.userId, req.query.id);
        return conversation ? res.status(200).json({ok:true,data:conversation}) : res.status(404).json({ok:false,error:{code:'NOT_FOUND',message:'Conversation not found'}});
      }
      return res.status(200).json({ok:true,data:await listConversations(auth.userId)});
    }
    if (req.method === 'POST') {
      const input = conversationSchema.parse(req.body);
      return res.status(201).json({ok:true,data:await createConversation(auth.userId,input.title)});
    }
    if (req.method === 'PATCH') {
      const input = conversationSchema.parse(req.body);
      const updated = await updateConversation(auth.userId,req.query.id,input.title);
      return updated ? res.status(200).json({ok:true,data:updated}) : res.status(404).json({ok:false,error:{code:'NOT_FOUND',message:'Conversation not found'}});
    }
    if (req.method === 'DELETE') {
      const deleted = await deleteConversation(auth.userId,req.query.id);
      return deleted ? res.status(200).json({ok:true,data:{deleted:true}}) : res.status(404).json({ok:false,error:{code:'NOT_FOUND',message:'Conversation not found'}});
    }
    return res.status(405).json({ok:false,error:{code:'METHOD_NOT_ALLOWED',message:'Unsupported method'}});
  } catch(error) {
    return res.status(error.message==='UNAUTHORIZED'?401:error.errors?400:500).json({ok:false,error:{code:error.errors?'VALIDATION_ERROR':'REQUEST_FAILED',message:error.errors?.[0]?.message||error.message}});
  }
}
