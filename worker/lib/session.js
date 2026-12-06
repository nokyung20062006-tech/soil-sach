import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { verifyToken } from './crypto.js';
import { parseJson } from './db.js';
import { jsonError } from './http.js';

export const SESSION_COOKIE = 'soil_session';
export const OAUTH_COOKIE = 'soil_oauth';
export const SESSION_TTL_SEC = 60 * 60 * 24 * 7;

// ponytail: fallback cố định cho dev local khi chưa set SESSION_SECRET; prod bắt buộc env.SESSION_SECRET.
const DEV_FALLBACK_SECRET = 'soil-sach-local-dev-secret-do-not-use-in-prod';

const USER_SELECT_SQL = `
  SELECT id, email, role, is_official, name, display_name, username,
         avatar_url, bio, fav_categories_json, phone, public_shelf,
         addresses_json, points_balance, joined_at
  FROM users
  WHERE id = ?
`;

const isHttps = (c) => {
  try {
    return new URL(c.req.url).protocol === 'https:';
  } catch {
    return false;
  }
};

export function setAuthCookie(c, name, value, maxAge) {
  setCookie(c, name, value, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: isHttps(c),
    maxAge,
  });
}

export function clearAuthCookie(c, name) {
  deleteCookie(c, name, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: isHttps(c),
  });
}

export function getSecret(env) {
  if (env?.SESSION_SECRET) return env.SESSION_SECRET;
  if (env?.ALLOW_DEMO_TOOLS === 'true') return DEV_FALLBACK_SECRET;
  throw new Error('SESSION_SECRET chưa được cấu hình cho môi trường production.');
}

export function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isOfficial: Boolean(row.is_official),
    name: row.name,
    displayName: row.display_name,
    username: row.username,
    avatar: row.avatar_url || '',
    bio: row.bio || '',
    favCategories: parseJson(row.fav_categories_json, []),
    phone: row.phone || '',
    publicShelf: Boolean(row.public_shelf),
    addresses: parseJson(row.addresses_json, []),
    pointsBalance: Number(row.points_balance ?? 0),
    joinedAt: row.joined_at,
  };
}

export async function loadUserById(db, userId) {
  if (!db || !userId) return null;
  const row = await db.prepare(USER_SELECT_SQL).bind(userId).first();
  return mapUserRow(row);
}

export async function attachSession(c, next) {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token || !c.env?.DB) {
    c.set('user', null);
    return next();
  }
  let user = null;
  try {
    const payload = await verifyToken(token, getSecret(c.env));
    if (payload?.sub) {
      user = await loadUserById(c.env.DB, payload.sub);
    }
  } catch {
    user = null;
  }
  c.set('user', user);
  return next();
}

export async function requireAuth(c, next) {
  if (!c.get('user')) {
    return jsonError(c, 401, 'Vui lòng đăng nhập để tiếp tục.');
  }
  return next();
}

export async function requireAdmin(c, next) {
  const user = c.get('user');
  if (!user) {
    return jsonError(c, 401, 'Vui lòng đăng nhập để tiếp tục.');
  }
  if (user.role !== 'admin') {
    return jsonError(c, 403, 'Bạn không có quyền thực hiện thao tác này.');
  }
  return next();
}
