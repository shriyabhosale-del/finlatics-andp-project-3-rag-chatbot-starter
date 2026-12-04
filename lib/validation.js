const { z } = require('zod');

const chatSchema = z.object({
  conversationId: z.string().min(1).nullable().optional().transform((value) => value || undefined),
  question: z.string().trim().min(1).max(10000),
  documentIds: z.array(z.string().min(1)).max(100).nullable().optional().transform((value) => value ?? []),
  mode: z.enum(['selected', 'all']).optional().default('selected')
});

const textDocumentSchema = z.object({
  name: z.string().trim().min(1).max(200),
  text: z.string().trim().min(20).max(500000)
});

const conversationSchema = z.object({
  title: z.string().trim().min(1).max(200).optional()
});

module.exports = { chatSchema, textDocumentSchema, conversationSchema };
