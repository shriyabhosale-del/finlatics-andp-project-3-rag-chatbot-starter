require('@next/env').loadEnvConfig(process.cwd());
const db = require('../lib/db');

(async () => {
  await db.query(`UPDATE documents
    SET status='failed', error='Processing was interrupted. Remove this document and upload it again.'
    WHERE status='processing' AND uploaded_at < NOW() - INTERVAL '2 minutes'`);
  console.log('Recovered stale processing records');
})()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(() => db.pool.end());
