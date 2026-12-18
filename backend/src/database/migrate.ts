import 'dotenv/config';
import { Pool } from 'pg';
import { runMigrations } from './migration.runner';

async function main() {
  const connectionString =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/hris';
  const pool = new Pool({ connectionString });

  try {
    const applied = await runMigrations(pool);
    if (applied.length === 0) {
      // eslint-disable-next-line no-console
      console.log('No pending migrations. Database is up to date.');
    } else {
      // eslint-disable-next-line no-console
      console.log(`Successfully applied migrations: ${applied.join(', ')}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Migration failed:', err);
  process.exit(1);
});
