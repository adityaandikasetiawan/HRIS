import { createCipheriv, createDecipheriv, createHmac, createHash, randomBytes } from 'crypto';

const PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const raw = process.env.EMAIL_ENCRYPTION_KEY ?? 'hris-dev-email-encryption-key-change-in-prod';
  return createHash('sha256').update(raw).digest();
}

function getHmacSecret(): string {
  return process.env.EMAIL_HASH_SECRET ?? process.env.EMAIL_ENCRYPTION_KEY ?? 'hris-dev-email-hmac-secret';
}

export function isEncryptedEmail(value: string): boolean {
  return value.startsWith(PREFIX);
}

export function hashEmail(plainEmail: string): string {
  const normalized = plainEmail.trim().toLowerCase();
  return createHmac('sha256', getHmacSecret()).update(normalized).digest('hex');
}

export function encryptEmail(plainEmail: string): string {
  const normalized = plainEmail.trim().toLowerCase();
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptEmail(storedValue: string): string {
  if (!isEncryptedEmail(storedValue)) {
    return storedValue;
  }
  const rest = storedValue.slice(PREFIX.length);
  const [ivHex, tagHex, cipherHex] = rest.split(':');
  if (!ivHex || !tagHex || !cipherHex) {
    return storedValue;
  }
  const key = getEncryptionKey();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function hashSensitive(plainValue: string): string {
  const normalized = plainValue.trim();
  return createHmac('sha256', getHmacSecret()).update(normalized).digest('hex');
}

export function encryptSensitive(plainValue: string): string {
  const normalized = plainValue.trim();
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitive(storedValue: string | null | undefined): string | null {
  if (!storedValue) return null;
  return decryptEmail(storedValue);
}
