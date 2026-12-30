import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';

const CIPHER_PREFIX = 'v1';
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;
const KEY_LENGTH_BYTES = 32;

export function parseEncryptionKey(rawKey: string): Buffer {
  const key = (rawKey ?? '').trim();
  if (!key) {
    throw new Error('META_TOKEN_ENCRYPTION_KEY is not configured');
  }
  if (/^[0-9a-fA-F]{64}$/.test(key)) {
    return Buffer.from(key, 'hex');
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(key)) {
    const decoded = Buffer.from(key, 'base64');
    if (decoded.length === KEY_LENGTH_BYTES) {
      return decoded;
    }
  }
  throw new Error(
    'META_TOKEN_ENCRYPTION_KEY must be a 32-byte key (64 hex characters or 32-byte base64)',
  );
}

/**
 * Encrypts sensitive Meta tokens with AES-256-GCM and a fresh 96-bit IV per value.
 */
export function encryptToken(plaintext: string, rawKey: string): string {
  if (!plaintext) {
    throw new Error('Cannot encrypt an empty token');
  }
  const key = parseEncryptionKey(rawKey);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    CIPHER_PREFIX,
    iv.toString('base64'),
    tag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

export function decryptToken(encryptedPayload: string, rawKey: string): string {
  const key = parseEncryptionKey(rawKey);
  const parts = (encryptedPayload ?? '').split(':');
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new Error('Invalid encrypted token format');
  }
  const iv = Buffer.from(parts[1], 'base64');
  const tag = Buffer.from(parts[2], 'base64');
  const ciphertext = Buffer.from(parts[3], 'base64');
  if (iv.length !== IV_LENGTH_BYTES || tag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error('Invalid encrypted token metadata');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function generateOAuthState(): string {
  return randomBytes(32).toString('hex');
}

export function hashOAuthState(state: string): string {
  return createHash('sha256').update(state).digest('hex');
}
