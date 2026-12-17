import { createHash, randomBytes } from 'node:crypto';

export const API_KEY_PREFIX = 'kh_live_';
export const USER_API_KEY_PREFIX = 'kh_user_';
const API_KEY_BYTES = 32;
const KEY_PREFIX_DISPLAY_LENGTH = 16;

export interface GeneratedApiKey {
  plaintextKey: string;
  keyPrefix: string;
  keyHash: string;
}

export function generateApiKey(prefix = API_KEY_PREFIX): GeneratedApiKey {
  const secret = randomBytes(API_KEY_BYTES).toString('base64url');
  const plaintextKey = `${prefix}${secret}`;
  return {
    plaintextKey,
    keyPrefix: plaintextKey.slice(0, KEY_PREFIX_DISPLAY_LENGTH),
    keyHash: hashApiKey(plaintextKey),
  };
}

export function hashApiKey(plaintextKey: string): string {
  return createHash('sha256').update(plaintextKey).digest('hex');
}

export function isApiKeyFormat(
  token: string,
  prefix = API_KEY_PREFIX,
): boolean {
  return (
    token.startsWith(prefix) &&
    token.length >= prefix.length + 16 &&
    token.length <= 200
  );
}
