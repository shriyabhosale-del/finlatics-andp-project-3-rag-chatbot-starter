-- Groq nomic embeddings use 768 dimensions instead of OpenAI's 1536 dimensions.
-- Existing OpenAI vectors cannot be safely mixed with Groq vectors.
DROP INDEX IF EXISTS document_chunks_embedding_idx;

ALTER TABLE document_chunks
  ALTER COLUMN embedding TYPE vector(768)
  USING NULL::vector(768);

DELETE FROM document_chunks;

UPDATE documents
SET status = 'failed',
    error = 'Embeddings were migrated to Groq. Re-upload this document to rebuild its Groq vectors.';

CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
  ON document_chunks USING hnsw (embedding vector_cosine_ops);
