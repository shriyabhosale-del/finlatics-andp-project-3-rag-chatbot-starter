const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { loadEnvConfig } = require('@next/env');

// Load environment variables from .env files
loadEnvConfig(process.cwd());

(async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    const sqlDirectory = path.join(process.cwd(), 'sql');
    const migrations = fs.readdirSync(sqlDirectory)
      .filter((file) => file.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    for (const migration of migrations) {
      await pool.query(fs.readFileSync(path.join(sqlDirectory, migration), 'utf8'));
      console.log(`Applied ${migration}`);
    }

    console.log('Database migrations completed');
  } finally {
    await pool.end();
  }
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
