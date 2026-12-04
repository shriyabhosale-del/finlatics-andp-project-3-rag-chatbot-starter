const { chatSchema,textDocumentSchema } = require('../lib/validation');
test('rejects empty chat question',()=>expect(()=>chatSchema.parse({question:' '})).toThrow());
test('accepts valid chat filters',()=>expect(chatSchema.parse({question:'Hello',documentIds:['d1'],mode:'selected'}).documentIds).toEqual(['d1']));
test('normalizes null conversation and document fields',()=>{const input=chatSchema.parse({conversationId:null,documentIds:null,question:'Hello'});expect(input.conversationId).toBeUndefined();expect(input.documentIds).toEqual([]);});
test('rejects empty text documents',()=>expect(()=>textDocumentSchema.parse({name:'Notes',text:''})).toThrow());
