import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const SCRYPT_KEYLEN = 64;
const SESSION_BYTES = 32;

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateSessionToken() {
  const rawToken = crypto.randomBytes(SESSION_BYTES).toString('hex');
  return { rawToken, tokenHash: hashToken(rawToken) };
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, SCRYPT_KEYLEN, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, expected.length, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function getVaultKey() {
  if (!env.vaultMasterKey || env.vaultMasterKey.length < 16) {
    throw new AppError(
      503,
      'VAULT_KEY_MISSING',
      'Vault encryption key (VAULT_MASTER_KEY) is not configured on the server.'
    );
  }
  return crypto.createHash('sha256').update(env.vaultMasterKey).digest();
}

export function isVaultConfigured() {
  return Boolean(env.vaultMasterKey && env.vaultMasterKey.length >= 16);
}

export function encryptSecretValue(plaintext) {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedValue: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function decryptSecretValue({ encryptedValue, iv, authTag }) {
  const key = getVaultKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskSecretPreview(plaintext) {
  const s = String(plaintext || '');
  if (s.length <= 6) return '••••••';
  return `••••${s.slice(-4)}`;
}
