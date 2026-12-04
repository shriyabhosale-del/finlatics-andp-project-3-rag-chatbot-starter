-- Local all-MiniLM embeddings use 384 dimensions.
DROP INDEX IF EXISTS document_chunks_embedding_idx;

ALTER TABLE document_chunks
  ALTER COLUMN embedding TYPE vector(384)
  USING NULL::vector(384);

DELETE FROM document_chunks;

UPDATE documents
SET status = 'failed',
    error = 'Embedding provider migrated. Re-upload this document to rebuild embeddings.';

CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
  ON document_chunks USING hnsw (embedding vector_cosine_ops);
