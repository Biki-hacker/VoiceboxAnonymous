import crypto from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2 = promisify(crypto.pbkdf2);

const ENV_SALT = process.env.ENCRYPTION_SALT;
const ENV_KEY = process.env.ENCRYPTION_KEY;

if (process.env.NODE_ENV === 'production' && (!ENV_KEY || !ENV_SALT)) {
  throw new Error('ENCRYPTION_KEY and ENCRYPTION_SALT must be defined in production.');
}

const SALT = ENV_SALT || 'default-salt-value';
const ENCRYPTION_KEY = ENV_KEY || 'default-encryption-key';

export interface EncryptedPayload {
  iv: string;
  content: string;
  tag?: string;
  version: '1.0.0' | '2.0.0';
  isEncrypted: true;
}

export type EncryptableField = string | EncryptedPayload;

interface DerivedKeyMaterial {
  key: Buffer;
  legacyIv: Buffer;
}

const derivedKeyCache = new Map<string, DerivedKeyMaterial>();

export const isEncryptedPayload = (value: unknown): value is EncryptedPayload =>
  Boolean(
    value &&
      typeof value === 'object' &&
      'iv' in value &&
      'content' in value &&
      typeof (value as EncryptedPayload).iv === 'string' &&
      typeof (value as EncryptedPayload).content === 'string'
  );

/**
 * Derive and cache 32-byte AES key + legacy 16-byte IV material via PBKDF2-SHA512.
 */
export const deriveKeyMaterial = async (
  password: string = ENCRYPTION_KEY,
  salt: string = SALT
): Promise<DerivedKeyMaterial> => {
  const cacheKey = `${password}\0${salt}`;
  const cached = derivedKeyCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  const keyMaterial = await pbkdf2(password, salt, 100000, 48, 'sha512');
  const material: DerivedKeyMaterial = {
    key: keyMaterial.subarray(0, 32),
    legacyIv: keyMaterial.subarray(32, 48),
  };
  derivedKeyCache.set(cacheKey, material);
  return material;
};

/**
 * Encrypt text using AES-256-GCM with a unique random 12-byte IV per payload.
 */
export async function encrypt(text: '', password?: string): Promise<''>;
export async function encrypt(text: string, password?: string): Promise<EncryptedPayload>;
export async function encrypt(
  text: string,
  password: string = ENCRYPTION_KEY
): Promise<string | EncryptedPayload> {
  try {
    if (!text) return text;

    const { key } = await deriveKeyMaterial(password, SALT);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const tag = cipher.getAuthTag().toString('hex');

    return {
      iv: iv.toString('hex'),
      content: encrypted,
      tag,
      version: '2.0.0',
      isEncrypted: true,
    };
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Dual-read decrypt supporting AES-256-GCM (v2.0.0), legacy AES-256-CBC (v1.0.0),
 * and legacy unencrypted plaintext values.
 */
export const decrypt = async <T>(
  encryptedData: T,
  password: string = ENCRYPTION_KEY
): Promise<T | string> => {
  try {
    if (!isEncryptedPayload(encryptedData)) {
      return encryptedData;
    }

    const { key } = await deriveKeyMaterial(password, SALT);
    const iv = Buffer.from(encryptedData.iv, 'hex');

    if (encryptedData.version === '2.0.0' || encryptedData.tag) {
      if (!encryptedData.tag) {
        throw new Error('Missing authentication tag for AES-256-GCM payload');
      }
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(Buffer.from(encryptedData.tag, 'hex'));
      let decrypted = decipher.update(encryptedData.content, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    }

    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    let decrypted = decipher.update(encryptedData.content, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    return encryptedData;
  }
};

interface EncryptableMongooseDoc {
  content?: unknown;
  text?: unknown;
  isModified(path: string): boolean;
}

export const encryptContent = async function (
  this: EncryptableMongooseDoc,
  next: (err?: Error) => void
): Promise<void> {
  if (this.isModified('content') && this.content && typeof this.content === 'string') {
    try {
      this.content = await encrypt(this.content);
    } catch (error) {
      return next(error instanceof Error ? error : new Error('Encryption failed'));
    }
  }

  if (this.isModified('text') && this.text && typeof this.text === 'string') {
    try {
      this.text = await encrypt(this.text);
    } catch (error) {
      return next(error instanceof Error ? error : new Error('Encryption failed'));
    }
  }

  return next();
};

interface MutableDecryptableDoc {
  content?: unknown;
  text?: unknown;
  pollQuestion?: unknown;
  pollOptions?: Array<{ text?: unknown }>;
  comments?: Array<{ text?: unknown }>;
}

const decryptDocumentFields = async <T extends MutableDecryptableDoc>(doc: T): Promise<T> => {
  if (!doc || typeof doc !== 'object') return doc;

  if (isEncryptedPayload(doc.content)) {
    doc.content = await decrypt(doc.content);
  }
  if (isEncryptedPayload(doc.text)) {
    doc.text = await decrypt(doc.text);
  }
  if (isEncryptedPayload(doc.pollQuestion)) {
    doc.pollQuestion = await decrypt(doc.pollQuestion);
  }
  if (Array.isArray(doc.pollOptions)) {
    for (const option of doc.pollOptions) {
      if (option && isEncryptedPayload(option.text)) {
        option.text = await decrypt(option.text);
      }
    }
  }
  if (Array.isArray(doc.comments)) {
    for (const comment of doc.comments) {
      if (comment && isEncryptedPayload(comment.text)) {
        comment.text = await decrypt(comment.text);
      }
    }
  }

  return doc;
};

export const decryptContent = async <T>(doc: T): Promise<T> => {
  if (!doc || typeof doc !== 'object') return doc;

  if (Array.isArray(doc)) {
    for (const item of doc) {
      if (item && typeof item === 'object') {
        await decryptDocumentFields(item as MutableDecryptableDoc);
      }
    }
    return doc;
  }

  await decryptDocumentFields(doc as MutableDecryptableDoc);
  return doc;
};
