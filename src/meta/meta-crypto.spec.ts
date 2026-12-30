import { randomBytes } from 'crypto';
import {
  decryptToken,
  encryptToken,
  generateOAuthState,
  hashOAuthState,
  parseEncryptionKey,
} from './meta-crypto';

describe('meta-crypto', () => {
  const hexKey = randomBytes(32).toString('hex');
  const base64Key = randomBytes(32).toString('base64');

  it('encrypts and decrypts tokens using a 64-hex AES-256-GCM key', () => {
    const token = 'EAA_sample_user_token_12345';
    const encrypted = encryptToken(token, hexKey);

    expect(encrypted).not.toContain(token);
    expect(encrypted.startsWith('v1:')).toBe(true);
    expect(decryptToken(encrypted, hexKey)).toBe(token);
  });

  it('supports 32-byte base64 keys and generates unique IVs per call', () => {
    const token = 'EAA_sample_page_token_67890';
    const first = encryptToken(token, base64Key);
    const second = encryptToken(token, base64Key);

    expect(first).not.toBe(second);
    expect(decryptToken(first, base64Key)).toBe(token);
    expect(decryptToken(second, base64Key)).toBe(token);
  });

  it('rejects tampered ciphertexts and auth tags', () => {
    const encrypted = encryptToken('secret-token', hexKey);
    const parts = encrypted.split(':');
    const tamperedTag = Buffer.from(parts[2], 'base64');
    tamperedTag[0] ^= 0xff;
    parts[2] = tamperedTag.toString('base64');

    expect(() => decryptToken(parts.join(':'), hexKey)).toThrow();
    expect(() => decryptToken('v1:bad', hexKey)).toThrow(
      'Invalid encrypted token format',
    );
  });

  it('rejects missing or wrong-length encryption keys without exposing the key', () => {
    const shortKey = 'too-short-secret-value';
    expect(() => parseEncryptionKey('')).toThrow(
      'META_TOKEN_ENCRYPTION_KEY is not configured',
    );
    expect(() => parseEncryptionKey(shortKey)).toThrow(
      'META_TOKEN_ENCRYPTION_KEY must be a 32-byte key',
    );
    try {
      parseEncryptionKey(shortKey);
    } catch (error: any) {
      expect(error.message).not.toContain(shortKey);
    }
  });

  it('creates random OAuth states and hashes them deterministically', () => {
    const stateA = generateOAuthState();
    const stateB = generateOAuthState();

    expect(stateA).toHaveLength(64);
    expect(stateA).not.toBe(stateB);
    expect(hashOAuthState(stateA)).toHaveLength(64);
    expect(hashOAuthState(stateA)).toBe(hashOAuthState(stateA));
  });
});
