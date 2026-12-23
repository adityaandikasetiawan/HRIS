import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Pool, PoolClient } from 'pg';
import {
  decryptEmail,
  decryptSensitive,
  encryptEmail,
  encryptSensitive,
  hashEmail,
  hashSensitive,
  isEncryptedEmail,
} from '../common/crypto.util';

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

async function encryptExistingEmployeeSensitiveFields(client: PoolClient): Promise<number> {
  const res = await client.query<{
    id: string;
    personal_email: string | null;
    company_email: string | null;
    phone_number: string | null;
    phone_number_hash: string | null;
    npwp: string | null;
    npwp_hash: string | null;
  }>(
    'SELECT id, personal_email, company_email, phone_number, phone_number_hash, npwp, npwp_hash FROM employees'
  );

  let updatedCount = 0;
  for (const row of res.rows) {
    const needsPersonal = Boolean(row.personal_email && !isEncryptedEmail(row.personal_email));
    const needsCompany = Boolean(row.company_email && !isEncryptedEmail(row.company_email));
    const needsPhone = Boolean(row.phone_number && !isEncryptedEmail(row.phone_number));
    const needsPhoneHash = Boolean(row.phone_number && !row.phone_number_hash);
    const needsNpwp = Boolean(row.npwp && !isEncryptedEmail(row.npwp));
    const needsNpwpHash = Boolean(row.npwp && !row.npwp_hash);

    if (
      !needsPersonal &&
      !needsCompany &&
      !needsPhone &&
      !needsPhoneHash &&
      !needsNpwp &&
      !needsNpwpHash
    ) {
      continue;
    }

    const plainPersonal = row.personal_email ? decryptSensitive(row.personal_email)?.trim() : null;
    const plainCompany = row.company_email ? decryptSensitive(row.company_email)?.trim() : null;
    const plainPhone = row.phone_number ? decryptSensitive(row.phone_number)?.trim() : null;
    const plainNpwp = row.npwp ? decryptSensitive(row.npwp)?.trim() : null;

    await client.query(
      `UPDATE employees
       SET personal_email = $1,
           company_email = $2,
           phone_number = $3,
           phone_number_hash = $4,
           npwp = $5,
           npwp_hash = $6,
           updated_at = NOW()
       WHERE id = $7`,
      [
        needsPersonal && plainPersonal ? encryptEmail(plainPersonal) : row.personal_email,
        needsCompany && plainCompany ? encryptEmail(plainCompany) : row.company_email,
        needsPhone && plainPhone ? encryptSensitive(plainPhone) : row.phone_number,
        plainPhone ? hashSensitive(plainPhone) : row.phone_number_hash,
        needsNpwp && plainNpwp ? encryptSensitive(plainNpwp) : row.npwp,
        plainNpwp ? hashSensitive(plainNpwp) : row.npwp_hash,
        row.id,
      ]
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
      const encryptedEmpCount = await encryptExistingEmployeeSensitiveFields(client);
      await client.query('COMMIT');
      if (encryptedCount > 0) {
        // eslint-disable-next-line no-console
        console.log(`Encrypted ${encryptedCount} existing user email record(s).`);
      }
      if (encryptedEmpCount > 0) {
        // eslint-disable-next-line no-console
        console.log(`Encrypted ${encryptedEmpCount} existing employee sensitive record(s).`);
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
