import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Pool, PoolClient } from 'pg';
import { decryptEmail, encryptEmail, hashEmail, isEncryptedEmail } from '../common/crypto.util';

async function encryptExistingUserEmails(client: PoolClient): Promise<number> {
  const res = await client.query<{ id: string; email: string; email_hash: string | null }>(
    'SELECT id, email, email_hash FROM users'
  );

  let updatedCount = 0;
  for (const row of res.rows) {
    const needsEncrypt = !isEncryptedEmail(row.email);
    const needsHash = !row.email_hash;
    if (!needsEncrypt && !needsHash) {
      continue;
    }

    const plainEmail = decryptEmail(row.email).trim().toLowerCase();
    const encryptedEmail = needsEncrypt ? encryptEmail(plainEmail) : row.email;
    const emailHash = hashEmail(plainEmail);

    await client.query(
      'UPDATE users SET email = $1, email_hash = $2, updated_at = NOW() WHERE id = $3',
      [encryptedEmail, emailHash, row.id]
    );
    updatedCount += 1;
  }

  return updatedCount;
}

export async function runMigrations(
  pool: Pool,
  migrationsDir = path.resolve(__dirname, '../../migrations')
): Promise<string[]> {
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const client = await pool.connect();
  const appliedNow: string[] = [];

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existingRes = await client.query<{ filename: string }>(
      'SELECT filename FROM schema_migrations'
    );
    const appliedSet = new Set(existingRes.rows.map((r) => r.filename));

    for (const file of files) {
      if (appliedSet.has(file)) {
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        appliedNow.push(file);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }

    // Encrypt any plaintext user emails (including existing seeded or previously inserted rows)
    await client.query('BEGIN');
    try {
      const encryptedCount = await encryptExistingUserEmails(client);
      await client.query('COMMIT');
      if (encryptedCount > 0) {
        // eslint-disable-next-line no-console
        console.log(`Encrypted ${encryptedCount} existing user email record(s).`);
      }
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  } finally {
    client.release();
  }

  return appliedNow;
}
