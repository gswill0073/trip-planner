import { readFile } from 'node:fs/promises';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Set DATABASE_URL before initializing the trail catalog.');

const client = new pg.Client({ connectionString });
try {
  await client.connect();
  await client.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'));
  console.log('Trail catalog schema is ready.');
} finally {
  await client.end();
}
