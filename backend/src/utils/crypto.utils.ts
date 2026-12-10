import crypto from 'crypto';
import { env } from '../config/env';

const ALGORITHM = 'aes-256-gcm';

function deriveAesKey(): Buffer {
  return crypto.createHash('sha256').update(env.CREDENTIALS_ENCRYPTION_KEY).digest();
}

/**
 * Encrypt sensitive provider credentials object using AES-256-GCM.
 */
export function encryptSecrets(payload: Record<string, unknown>): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const json = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt AES-256-GCM payload back to credentials object.
 */
export function decryptSecrets<T extends Record<string, unknown> = Record<string, unknown>>(
  encryptedText: string | null | undefined
): T {
  if (!encryptedText) return {} as T;
  const parts = encryptedText.split(':');
  if (parts.length !== 3) {
    throw new Error('Corrupted encrypted credentials format.');
  }

  const [ivHex, tagHex, dataHex] = parts;
  const key = deriveAesKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString('utf8')) as T;
}

/**
 * Mask a secret string before returning configuration to frontend.
 */
export function maskSecretValue(secret: unknown): string {
  if (typeof secret !== 'string' || !secret.trim()) return '';
  if (secret.length <= 6) return '••••••';
  return `••••${secret.slice(-4)}`;
}

/**
 * Safely mask sensitive keys in a credentials object (never expose API tokens/passwords to UI).
 */
export function maskCredentialsObject(creds: Record<string, unknown>): Record<string, string> {
  const sensitivePattern = /pass|secret|token|key|auth|private|credential/i;
  const masked: Record<string, string> = {};

  for (const [k, v] of Object.entries(creds)) {
    if (v === undefined || v === null) continue;
    if (sensitivePattern.test(k)) {
      masked[k] = maskSecretValue(String(v));
    } else {
      masked[k] = String(v);
    }
  }
  return masked;
}

/**
 * Constant-time HMAC-SHA256 webhook signature verification (compatible with Meta X-Hub-Signature-256).
 */
export function verifyHmacSha256Signature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!signatureHeader || !appSecret) return false;
  const expected =
    'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');

  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
