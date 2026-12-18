-- Encrypt user emails with blind index (email_hash)

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_hash VARCHAR(64);

DROP INDEX IF EXISTS idx_users_email_lower;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_hash
  ON users (email_hash)
  WHERE email_hash IS NOT NULL;
