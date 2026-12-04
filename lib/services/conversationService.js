const crypto = require('crypto');
const db = require('../db');

async function createConversation(userId, title = 'New conversation') {
  const id = crypto.randomUUID();
  await db.query('INSERT INTO conversations(id,user_id,title) VALUES($1,$2,$3)', [id, userId, title]);
  return { id, title };
}

async function listConversations(userId) {
  const result = await db.query(`SELECT c.id,c.title,c.created_at AS "createdAt",c.updated_at AS "updatedAt",
    (SELECT content FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS preview
    FROM conversations c WHERE c.user_id=$1 ORDER BY c.updated_at DESC`, [userId]);
  return result.rows;
}

async function getConversation(userId, conversationId) {
  const conversation = await db.query('SELECT id,title FROM conversations WHERE id=$1 AND user_id=$2', [conversationId, userId]);
  if (!conversation.rows[0]) return null;
  const messages = await db.query(`SELECT id,role,content,source_document_ids AS "sourceDocumentIds",created_at AS "createdAt"
    FROM messages WHERE conversation_id=$1 AND user_id=$2 ORDER BY created_at ASC`, [conversationId, userId]);
  return { ...conversation.rows[0], messages: messages.rows };
}

async function updateConversation(userId, conversationId, title) {
  const result = await db.query('UPDATE conversations SET title=$3,updated_at=NOW() WHERE id=$1 AND user_id=$2 RETURNING id,title', [conversationId, userId, title]);
  return result.rows[0] || null;
}

async function deleteConversation(userId, conversationId) {
  const result = await db.query('DELETE FROM conversations WHERE id=$1 AND user_id=$2 RETURNING id', [conversationId, userId]);
  return result.rowCount === 1;
}

async function addMessage({ userId, conversationId, role, content, sourceDocumentIds = [], id }) {
  const ownership = await db.query('SELECT id FROM conversations WHERE id=$1 AND user_id=$2', [conversationId, userId]);
  if (!ownership.rows[0]) throw new Error('UNAUTHORIZED_CONVERSATION');

  const messageId = id || crypto.randomUUID();
  await db.query(`INSERT INTO messages(id,conversation_id,user_id,role,content,source_document_ids)
                  VALUES($1,$2,$3,$4,$5,$6)`, [messageId, conversationId, userId, role, content, sourceDocumentIds]);
  await db.query('UPDATE conversations SET updated_at=NOW() WHERE id=$1 AND user_id=$2', [conversationId, userId]);
  return messageId;
}

async function recentHistory(userId, conversationId, limit = 12) {
  const result = await db.query(`SELECT role,content FROM messages WHERE conversation_id=$1 AND user_id=$2
    ORDER BY created_at DESC LIMIT $3`, [conversationId, userId, limit]);
  return result.rows.reverse();
}

module.exports = { createConversation, listConversations, getConversation, updateConversation, deleteConversation, addMessage, recentHistory };
