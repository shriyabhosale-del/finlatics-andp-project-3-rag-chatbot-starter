const { estimateTokens, limitContextChunks } = require('../lib/contextWindow');

test('limits context to the configured top chunk count', () => {
  const chunks = Array.from({ length: 20 }, (_, i) => ({ text: `chunk ${i}` }));
  expect(limitContextChunks(chunks, 5)).toHaveLength(5);
});

test('returns a positive token estimate', () => {
  expect(estimateTokens('This is a representative PDF sentence.')).toBeGreaterThan(0);
});
