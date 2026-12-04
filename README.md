# Production RAG Document Chatbot

A Next.js document-aware chatbot using PostgreSQL + pgvector, Groq embeddings and generation, NextAuth, and Server-Sent Events.

## Features

- Multiple PDF and pasted-text knowledge sources
- 500-token chunks with 50-token overlap and page metadata
- Groq `nomic-embed-text-v1_5` embeddings
- User/document-filtered cosine vector retrieval
- Groq streamed chat generation
- Persistent conversations and recent-history context
- Source-accurate [1] citations delivered over SSE
- Streaming token rendering, copy, regenerate, share, and document management

## Setup

1. Install PostgreSQL and enable pgvector.
2. Copy `.env.example` to `.env.local` and configure `GROQ_API_KEY`.
3. Install dependencies: `npm install`
4. Run `npm run db:migrate`
5. Start: `npm run dev`

## Environment

- `DATABASE_URL`: PostgreSQL connection string
- `NEXTAUTH_SECRET`, `NEXTAUTH_URL`: NextAuth configuration
- `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`: Credentials login
- `GROQ_API_KEY`: Groq API key used for both embeddings and chat
- `GROQ_MODEL`: Groq chat model
- `GROQ_EMBEDDING_MODEL`: Embedding model, default `nomic-embed-text-v1_5`
- `RAG_TOP_K`, `RAG_SIMILARITY_THRESHOLD`
- `CONVERSATION_HISTORY_WINDOW`
- `CHUNK_SIZE_TOKENS`, `CHUNK_OVERLAP_TOKENS`

Existing 1536-dimensional OpenAI vectors must be migrated and documents re-ingested as 768-dimensional Groq vectors.

## API

- `POST /api/upload` — multipart PDF upload
- `POST /api/text-document` — pasted text ingestion
- `GET|DELETE /api/documents` — list or remove documents
- `GET|POST|PATCH|DELETE /api/conversations` — conversation management
- `POST /api/chat` — SSE chat response (`meta`, `sources`, `token`, `done`, `error`)

## Testing

Run unit tests with `npm test`. Live PDF, embedding, Groq, database, and SSE behavior require configured credentials and PostgreSQL.
