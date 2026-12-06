// Web Crypto API helpers cho HMAC-SHA256 token và Google OAuth PKCE S256.

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(str) {
  if (typeof str !== 'string' || !str) return null;
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  try {
    const bin = atob(b64);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signToken(payload, secret, ttlSec = 604800) {
  if (!secret) throw new Error('Missing HMAC secret.');
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, exp: now + ttlSec };
  const data = toB64Url(enc.encode(JSON.stringify(body)));
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return `${data}.${toB64Url(new Uint8Array(sig))}`;
}

export async function verifyToken(token, secret) {
  if (typeof token !== 'string' || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const dataBytes = fromB64Url(data);
  const sigBytes = fromB64Url(sig);
  if (!dataBytes || !sigBytes) return null;

  try {
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(data));
    if (!valid) return null;
    const parsed = JSON.parse(dec.decode(dataBytes));
    const now = Math.floor(Date.now() / 1000);
    if (!parsed || typeof parsed.exp !== 'number' || now >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function randomHex(bytes = 16) {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(verifier));
  return toB64Url(new Uint8Array(digest));
}

export function safeReturnTo(raw) {
  if (typeof raw !== 'string') return '/';
  const s = raw.trim();
  if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\')) return '/';
  return s;
}
