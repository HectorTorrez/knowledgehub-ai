import { createHash, randomBytes } from 'node:crypto';

export const API_KEY_PREFIX = 'kh_live_';
const API_KEY_BYTES = 32;
const KEY_PREFIX_DISPLAY_LENGTH = 16;

export interface GeneratedApiKey {
  plaintextKey: string;
  keyPrefix: string;
  keyHash: string;
}

export function generateApiKey(): GeneratedApiKey {
  const secret = randomBytes(API_KEY_BYTES).toString('base64url');
  const plaintextKey = `${API_KEY_PREFIX}${secret}`;
  return {
    plaintextKey,
    keyPrefix: plaintextKey.slice(0, KEY_PREFIX_DISPLAY_LENGTH),
    keyHash: hashApiKey(plaintextKey),
  };
}

export function hashApiKey(plaintextKey: string): string {
  return createHash('sha256').update(plaintextKey).digest('hex');
}

export function isApiKeyFormat(token: string): boolean {
  return (
    token.startsWith(API_KEY_PREFIX) &&
    token.length >= API_KEY_PREFIX.length + 16 &&
    token.length <= 200
  );
}
