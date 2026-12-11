import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { pkceChallenge, randomHex, safeReturnTo, signToken, verifyToken } from '../lib/crypto.js';
import { nowIso } from '../lib/db.js';
import { jsonError } from '../lib/http.js';
import {
  OAUTH_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_SEC,
  clearAuthCookie,
  getSecret,
  loadUserById,
  setAuthCookie,
} from '../lib/session.js';

export async function loadFullUserPayload(db, baseUser) {
  if (!db || !baseUser) return null;
  const [favRes, ptRes] = await Promise.all([
    db.prepare('SELECT book_sku FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC').bind(baseUser.id).all(),
    db
      .prepare('SELECT id, delta, reason, ref_type, ref_id, expires_at, created_at FROM point_transactions WHERE user_id = ? ORDER BY created_at DESC')
      .bind(baseUser.id)
      .all(),
  ]);
  return {
    ...baseUser,
    favorites: (favRes?.results || []).map((r) => r.book_sku),
    points: (ptRes?.results || []).map((r) => ({
      id: r.id,
      date: r.created_at,
      text: r.reason,
      delta: r.delta,
      refType: r.ref_type,
      refId: r.ref_id,
      expiresAt: r.expires_at,
    })),
  };
}

async function uniqueUsername(db, rawBase) {
  let base = String(rawBase || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 22);
  if (base.length < 3) base = `${base}bandoc`.slice(0, 10);

  let candidate = base;
  for (let i = 0; i < 20; i++) {
    const taken = await db.prepare('SELECT 1 FROM users WHERE username = ?').bind(candidate).first();
    if (!taken) return candidate;
    const suffix = `_${randomHex(i < 5 ? 2 : 3)}`;
    candidate = `${base.slice(0, 30 - suffix.length)}${suffix}`;
  }
  return `u_${randomHex(4)}`;
}

const failOAuth = (c) => {
  clearAuthCookie(c, OAUTH_COOKIE);
  return c.redirect('/?auth_error=google', 302);
};

const authRoutes = new Hono();

authRoutes.get('/me', async (c) => {
  const demoToolsEnabled = c.env?.ALLOW_DEMO_TOOLS === 'true';
  const googleOAuthEnabled = Boolean(c.env?.GOOGLE_CLIENT_ID && c.env?.GOOGLE_CLIENT_SECRET);
  const baseUser = c.get('user') || null;
  const user = baseUser && c.env?.DB ? await loadFullUserPayload(c.env.DB, baseUser) : null;
  return c.json({ user, demoToolsEnabled, googleOAuthEnabled });
});

authRoutes.get('/google/start', async (c) => {
  if (!c.env?.GOOGLE_CLIENT_ID || !c.env?.GOOGLE_CLIENT_SECRET) {
    return jsonError(c, 503, 'Đăng nhập Google chưa được cấu hình trên máy chủ.');
  }
  const returnTo = safeReturnTo(c.req.query('returnTo'));
  const state = randomHex(16);
  const codeVerifier = randomHex(32);
  const codeChallenge = await pkceChallenge(codeVerifier);
  const oauthToken = await signToken({ state, codeVerifier, returnTo }, getSecret(c.env), 600);
  setAuthCookie(c, OAUTH_COOKIE, oauthToken, 600);

  const origin = new URL(c.req.url).origin;
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', c.env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  return c.redirect(authUrl.toString(), 302);
});

authRoutes.get('/google/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  const errParam = c.req.query('error');
  const oauthToken = getCookie(c, OAUTH_COOKIE);

  if (errParam || !code || !state || !oauthToken || !c.env?.GOOGLE_CLIENT_ID || !c.env?.GOOGLE_CLIENT_SECRET || !c.env?.DB) {
    return failOAuth(c);
  }

  let secret;
  try {
    secret = getSecret(c.env);
  } catch {
    return failOAuth(c);
  }

  const oauthData = await verifyToken(oauthToken, secret);
  if (!oauthData || oauthData.state !== state || !oauthData.codeVerifier) {
    return failOAuth(c);
  }

  const redirectUri = `${new URL(c.req.url).origin}/api/auth/google/callback`;
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID,
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: oauthData.codeVerifier,
    }),
  });
  if (!tokenRes.ok) return failOAuth(c);
  const tokenJson = await tokenRes.json().catch(() => null);
  if (!tokenJson?.access_token) return failOAuth(c);

  const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!infoRes.ok) return failOAuth(c);
  const profile = await infoRes.json().catch(() => null);
  if (!profile?.sub || !profile?.email || profile.email_verified !== true) {
    return failOAuth(c);
  }

  const googleSub = String(profile.sub);
  const email = String(profile.email).trim().toLowerCase();
  const adminEmails = new Set(
    String(c.env.ADMIN_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const isEnvAdmin = adminEmails.has(email);
  const now = nowIso();

  const existing = await c.env.DB
    .prepare('SELECT id, role FROM users WHERE google_sub = ? OR email = ? LIMIT 1')
    .bind(googleSub, email)
    .first();

  const role = isEnvAdmin || existing?.role === 'admin' ? 'admin' : 'user';

  let userId;
  if (existing) {
    userId = existing.id;
    await c.env.DB
      .prepare('UPDATE users SET google_sub = ?, email = ?, role = ?, updated_at = ? WHERE id = ?')
      .bind(googleSub, email, role, now, userId)
      .run();
  } else {
    userId = crypto.randomUUID();
    const rawName = String(profile.name || email.split('@')[0] || 'Bạn đọc').trim();
    const name = rawName.slice(0, 80) || 'Bạn đọc';
    const displayName = String(profile.given_name || name).trim().slice(0, 40) || name.slice(0, 40);
    const username = await uniqueUsername(c.env.DB, email.split('@')[0] || name);
    const avatarUrl = typeof profile.picture === 'string' && profile.picture.startsWith('https://') ? profile.picture : '';

    await c.env.DB
      .prepare(
        `INSERT INTO users (
          id, google_sub, email, role, is_official, name, display_name, username, avatar_url, joined_at, updated_at
        ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
      )
      .bind(userId, googleSub, email, role, name, displayName, username, avatarUrl, now, now)
      .run();
  }

  const sessionToken = await signToken({ sub: userId }, secret, SESSION_TTL_SEC);
  setAuthCookie(c, SESSION_COOKIE, sessionToken, SESSION_TTL_SEC);
  clearAuthCookie(c, OAUTH_COOKIE);

  return c.redirect(safeReturnTo(oauthData.returnTo), 302);
});

authRoutes.post('/logout', (c) => {
  clearAuthCookie(c, SESSION_COOKIE);
  return c.json({ ok: true });
});

authRoutes.post('/demo', async (c) => {
  if (c.env?.ALLOW_DEMO_TOOLS !== 'true') {
    return jsonError(c, 403, 'Chức năng đăng nhập demo đang tắt.');
  }
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa sẵn sàng.');
  }
  const baseUser = await loadUserById(c.env.DB, 'demo-minhanh');
  if (!baseUser) {
    return jsonError(c, 404, 'Không tìm thấy tài khoản demo.');
  }
  const token = await signToken({ sub: baseUser.id }, getSecret(c.env), SESSION_TTL_SEC);
  setAuthCookie(c, SESSION_COOKIE, token, SESSION_TTL_SEC);
  const user = await loadFullUserPayload(c.env.DB, baseUser);
  return c.json({ user });
});

export default authRoutes;
