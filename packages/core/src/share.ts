import { DEFAULT_SETTINGS, loadSettings, type Settings } from './settings';

/**
 * Share links: the settings that differ from the defaults, as JSON in base64url, after "#s=".
 * The hash never reaches a server. The user's logo is never included (it stays in their browser).
 */
export const SHARE_PREFIX = '#s=';

const toB64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const fromB64url = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

export function encodeShare(s: Settings): string {
  const diff: Record<string, unknown> = {};
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    if (k === 'logo') continue; // personal: never shared
    if (s[k] !== DEFAULT_SETTINGS[k]) diff[k] = s[k];
  }
  return SHARE_PREFIX + toB64url(new TextEncoder().encode(JSON.stringify(diff)));
}

/** Reads a share hash. Returns null if there is none or it is damaged. */
export function decodeShare(hash: string): Settings | null {
  if (!hash.startsWith(SHARE_PREFIX)) return null;
  try {
    const json = new TextDecoder().decode(fromB64url(hash.slice(SHARE_PREFIX.length)));
    const raw = JSON.parse(json);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return { ...loadSettings(raw), logo: 'boo' };
  } catch {
    return null;
  }
}
