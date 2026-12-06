import crypto from 'node:crypto';
import { describe, it, expect, beforeAll } from 'vitest';
import type { EncryptedPayload } from '../utils/cryptoUtils';

let encrypt: typeof import('../utils/cryptoUtils').encrypt;
let decrypt: typeof import('../utils/cryptoUtils').decrypt;
let encryptContent: typeof import('../utils/cryptoUtils').encryptContent;
let decryptContent: typeof import('../utils/cryptoUtils').decryptContent;
let deriveKeyMaterial: typeof import('../utils/cryptoUtils').deriveKeyMaterial;

beforeAll(async () => {
  process.env.ENCRYPTION_KEY = 'test_only_32_char_encryption_key';
  process.env.ENCRYPTION_SALT = 'test_only_encryption_salt_001';
  const cryptoUtils = await import('../utils/cryptoUtils');
  ({ encrypt, decrypt, encryptContent, decryptContent, deriveKeyMaterial } = cryptoUtils);
});

describe('cryptoUtils AES-256-GCM + legacy AES-256-CBC dual-read', () => {
  it('encrypts with AES-256-GCM v2.0.0 and unique random IVs per call', async () => {
    const plaintext = 'Anonymous whistleblower report 🛡️ — café & 日本語';
    const first = await encrypt(plaintext);
    const second = await encrypt(plaintext);

    expect(first).toMatchObject({
      version: '2.0.0',
      isEncrypted: true,
    });
    expect(first.iv).toHaveLength(24);
    expect(first.tag).toHaveLength(32);
    expect(first.iv).not.toBe(second.iv);
    expect(first.content).not.toBe(second.content);

    expect(await decrypt(first)).toBe(plaintext);
    expect(await decrypt(second)).toBe(plaintext);
  });

  it('rejects tampered AES-256-GCM ciphertext/tag instead of leaking corrupted plaintext', async () => {
    const encrypted = await encrypt('Sensitive HR report');
    const tampered: EncryptedPayload = {
      ...encrypted,
      content: `${encrypted.content.slice(0, -2)}ff`,
    };
    const result = await decrypt(tampered);
    expect(result).toEqual(tampered);
  });

  it('decrypts legacy v1.0.0 AES-256-CBC payloads seamlessly', async () => {
    const legacyPlaintext = 'Legacy production encrypted feedback record';
    const { key, legacyIv } = await deriveKeyMaterial();
    const cipher = crypto.createCipheriv('aes-256-cbc', key, legacyIv);
    let legacyContent = cipher.update(legacyPlaintext, 'utf8', 'hex');
    legacyContent += cipher.final('hex');

    const legacyPayload: EncryptedPayload = {
      iv: legacyIv.toString('hex'),
      content: legacyContent,
      version: '1.0.0',
      isEncrypted: true,
    };

    expect(await decrypt(legacyPayload)).toBe(legacyPlaintext);
  });

  it('passes through legacy plaintext strings and nullish values unchanged', async () => {
    expect(await decrypt('legacy plaintext post')).toBe('legacy plaintext post');
    expect(await decrypt(null)).toBeNull();
    expect(await decrypt('')).toBe('');
    expect(await encrypt('')).toBe('');
  });

  it('returns original object when ciphertext is malformed rather than crashing', async () => {
    const malformed = { iv: 'deadbeef', content: 'not-valid-hex', isEncrypted: true as const };
    const result = await decrypt(malformed);
    expect(result).toEqual(malformed);
  });

  it('supports Mongoose pre-save encryptContent and post-query decryptContent helpers', async () => {
    const fakeDoc: {
      content: string | EncryptedPayload;
      text: string | EncryptedPayload;
      isModified: (field: string) => boolean;
    } = {
      content: 'Confidential feedback item',
      text: 'Confidential comment text',
      isModified: (field) => field === 'content' || field === 'text',
    };

    let nextErr: Error | undefined;
    await encryptContent.call(fakeDoc, (err) => {
      nextErr = err;
    });

    expect(nextErr).toBeUndefined();
    expect((fakeDoc.content as EncryptedPayload).isEncrypted).toBe(true);
    expect((fakeDoc.content as EncryptedPayload).version).toBe('2.0.0');
    expect((fakeDoc.text as EncryptedPayload).isEncrypted).toBe(true);

    const decryptedDoc = await decryptContent({ ...fakeDoc });
    expect(decryptedDoc.content).toBe('Confidential feedback item');
  });
});
