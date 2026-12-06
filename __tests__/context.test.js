const { estimateTokens, limitContextChunks } = require('../lib/contextWindow');
const { buildMessages } = require('../lib/services/ragService');

test('limits context to the configured top chunk count', () => {
  const chunks = Array.from({ length: 20 }, (_, i) => ({ text: `chunk ${i}` }));
  expect(limitContextChunks(chunks, 5)).toHaveLength(5);
});

test('summary prompts include chunks from multiple documents', () => {
  const chunks = ['A.pdf','B.pdf','C.pdf'].flatMap((name, docIndex) =>
    Array.from({ length: 4 }, (_, i) => ({
      document_id: `doc-${docIndex}`,
      document_name: name,
      page_number: i + 1,
      text: `${name} content ${i + 1}`
    }))
  );
  const messages = buildMessages({ question: 'Summarize all selected PDFs together', history: [], chunks });
  const prompt = messages.map((message) => message.content).join('\n');
  expect(prompt).toContain('A.pdf');
  expect(prompt).toContain('B.pdf');
  expect(prompt).toContain('C.pdf');
});

test('returns a positive token estimate', () => {
  expect(estimateTokens('This is a representative PDF sentence.')).toBeGreaterThan(0);
});
