import crypto from 'crypto';
import { getAuthContext } from '../../lib/auth';
import { chatSchema } from '../../lib/validation';
import { createConversation, addMessage, recentHistory } from '../../lib/services/conversationService';
import { retrieveContext, buildMessages } from '../../lib/services/ragService';
import { streamGroq } from '../../lib/groq';

export const config = { api: { bodyParser: { sizeLimit: '1mb' }, externalResolver: true } };

function event(res, name, data) { res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`); }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok:false, error:{ code:'METHOD_NOT_ALLOWED', message:'POST required' } });
  let controller;
  let persisted = false;
  try {
    const auth = await getAuthContext(req, res);
    const input = chatSchema.parse(req.body);

    let conversationId = input.conversationId;
    if (!conversationId) {
      const conversation = await createConversation(auth.userId, input.question.slice(0, 50));
      conversationId = conversation.id;
    }

    const history = await recentHistory(auth.userId, conversationId, Number(process.env.CONVERSATION_HISTORY_WINDOW || 12));
    await addMessage({ userId:auth.userId, conversationId, role:'user', content:input.question, sourceDocumentIds:input.documentIds });

    const documentIds = input.mode === 'all' ? [] : input.documentIds;
    const retrieval = await retrieveContext({
      question: input.question,
      history,
      userId: auth.userId,
      documentIds,
      topK: Number(process.env.RAG_TOP_K || 5),
      threshold: Number(process.env.RAG_SIMILARITY_THRESHOLD || 0.05)
    });

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const messageId = crypto.randomUUID();
    event(res, 'meta', { conversationId, messageId });
    event(res, 'sources', { sources: retrieval.sources });

    controller = new AbortController();
    req.on('close', () => controller?.abort());

    const stream = await streamGroq({
      messages: buildMessages({ question: input.question, history, chunks: retrieval.chunks }),
      abortSignal: controller.signal
    });

    let answer = '';
    for await (const chunk of stream) {
      if (controller.signal.aborted) break;
      const text = chunk.choices?.[0]?.delta?.content || '';
      if (text) { answer += text; event(res, 'token', { text }); }
    }

    if (!controller.signal.aborted) {
      await addMessage({
        userId:auth.userId,
        conversationId,
        role:'assistant',
        content: answer || 'I could not generate a response.',
        sourceDocumentIds: retrieval.sources.map((source) => source.documentId),
        id: messageId
      });
      persisted = true;
      event(res, 'done', { status:'completed', messageId });
    }
  } catch (error) {
    if (error.message === 'UNAUTHORIZED') {
      return res.status(401).json({ ok:false, error:{ code:'UNAUTHORIZED', message:'Authentication required' } });
    }
    if (error.message === 'UNAUTHORIZED_CONVERSATION') {
      return res.status(403).json({ ok:false, error:{ code:'FORBIDDEN', message:'Conversation does not belong to this user' } });
    }
    if (!res.headersSent) {
      const message = error?.error?.message || error.errors?.[0]?.message || error.message;
      return res.status(error.errors ? 400 : 500).json({ ok:false, error:{ code:error.errors?'VALIDATION_ERROR':'CHAT_FAILED', message } });
    }
    if (!persisted) {
      const upstreamMessage = error?.error?.message || error?.message;
      event(res, 'error', {
        message: error.message === 'Request aborted'
          ? 'Generation was cancelled'
          : (upstreamMessage || 'Generation failed')
      });
    }
  } finally {
    if (res.writableEnded === false) res.end();
  }
}
