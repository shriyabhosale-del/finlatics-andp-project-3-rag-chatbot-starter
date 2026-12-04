# Vercel Deployment

## Required environment variables

Set these in Vercel Project Settings → Environment Variables:

- `DATABASE_URL`: Hosted PostgreSQL connection string. A local `localhost` URL cannot be reached by Vercel.
- `PGSSLMODE=require` if the hosted provider requires TLS.
- `NEXTAUTH_SECRET`: A random 32+ character secret. Generate with `openssl rand -base64 32`.
- `NEXTAUTH_URL`: Production deployment URL, for example `https://your-project.vercel.app`.
- `GROQ_API_KEY`
- `GROQ_MODEL=openai/gpt-oss-20b`
- `DEMO_USER_EMAIL`
- `DEMO_USER_PASSWORD`
- `EMBEDDING_PROVIDER=local` is acceptable locally. It may not be reliable on serverless Vercel due to model download/memory limits.

Do not commit `.env` or real API keys.

Redeploy after changing environment variables.

## Database

Create a hosted PostgreSQL database with pgvector enabled, for example Neon, Supabase, or Vercel Postgres. Run migrations against that database:

```powershell
$env:DATABASE_URL="<hosted-postgres-url>"
$env:PGSSLMODE="require"
npm run db:migrate
```

## Verify deployment

Open:

```text
https://your-project.vercel.app/api/health
```

It should report `databaseConnected: true` and no secret values. If it reports missing configuration, fix Vercel environment variables and redeploy.
