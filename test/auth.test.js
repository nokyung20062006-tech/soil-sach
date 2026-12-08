import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import app from '../worker/index.js';
import { pkceChallenge, randomHex, safeReturnTo, signToken, verifyToken } from '../worker/lib/crypto.js';
import { getSecret } from '../worker/lib/session.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');
const contactStatusSql = fs.readFileSync(new URL('../migrations/0003_contact_status.sql', import.meta.url), 'utf8');
const booksRealSql = fs.readFileSync(new URL('../migrations/0004_books_real_data.sql', import.meta.url), 'utf8');
const diemXanhV2Sql = fs.readFileSync(new URL('../migrations/0005_diem_xanh_v2.sql', import.meta.url), 'utf8');
const postHelpfulSql = fs.readFileSync(new URL('../migrations/0006_post_helpful_points.sql', import.meta.url), 'utf8');
const hiddenSql = fs.readFileSync(new URL('../migrations/0007_admin_books_hidden.sql', import.meta.url), 'utf8');

function openTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(initSql);
  db.exec(seedSql);
  db.exec(contactStatusSql);
  db.exec(booksRealSql);
  db.exec(diemXanhV2Sql);
  db.exec(postHelpfulSql);
  db.exec(hiddenSql);
  return {
    raw: db,
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...args) {
          params = args;
          return stmt;
        },
        async first() {
          return db.prepare(sql).get(...params) ?? null;
        },
        async all() {
          return { results: db.prepare(sql).all(...params) };
        },
        async run() {
          return db.prepare(sql).run(...params);
        },
        runSync() {
          return db.prepare(sql).run(...params);
        },
      };
      return stmt;
    },
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const results = stmts.map((s) => s.runSync());
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function extractCookies(res) {
  const list = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean);
  const map = {};
  for (const raw of list) {
    const [pair] = raw.split(';');
    const eq = pair.indexOf('=');
    if (eq > 0) map[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return {
    list,
    map,
    header: Object.entries(map)
      .filter(([, v]) => v !== '')
      .map(([k, v]) => `${k}=${v}`)
      .join('; '),
  };
}

test('crypto helpers: HMAC sign/verify, tamper, expired token, PKCE S256, safeReturnTo', async () => {
  const secret = 'test-secret-32-chars-minimum-12345';
  const token = await signToken({ sub: 'u1', role: 'user' }, secret, 60);
  const verified = await verifyToken(token, secret);
  assert.equal(verified.sub, 'u1');
  assert.equal(verified.role, 'user');

  // Tamper payload or signature
  const [data, sig] = token.split('.');
  assert.equal(await verifyToken(`${data}x.${sig}`, secret), null);
  assert.equal(await verifyToken(`${data}.${sig.slice(0, -1)}A`, secret), null);
  assert.equal(await verifyToken(token, 'wrong-secret'), null);

  // Expired token
  const expired = await signToken({ sub: 'u1' }, secret, -5);
  assert.equal(await verifyToken(expired, secret), null);

  // PKCE & randomHex
  assert.equal(randomHex(16).length, 32);
  const challenge = await pkceChallenge('verifier-123');
  assert.ok(challenge.length > 20 && !challenge.includes('=') && !challenge.includes('+'));

  // safeReturnTo
  assert.equal(safeReturnTo('/tai-khoan?tab=ho-so'), '/tai-khoan?tab=ho-so');
  assert.equal(safeReturnTo('//evil.com'), '/');
  assert.equal(safeReturnTo('https://evil.com'), '/');
  assert.equal(safeReturnTo('/\\evil.com'), '/');
  assert.equal(safeReturnTo(null), '/');

  // getSecret
  assert.throws(() => getSecret({}), /SESSION_SECRET/);
  assert.ok(getSecret({ ALLOW_DEMO_TOOLS: 'true' }).length >= 16);
});

test('GET /api/auth/me flags & POST /api/auth/demo gating', async () => {
  const db = openTestDb();

  // Mặc định ALLOW_DEMO_TOOLS = 'false' & không có Google secret
  const meDefault = await app.request('/api/auth/me', {}, { DB: db, ALLOW_DEMO_TOOLS: 'false' });
  assert.equal(meDefault.status, 200);
  assert.deepEqual(await meDefault.json(), {
    user: null,
    demoToolsEnabled: false,
    googleOAuthEnabled: false,
  });

  // Có Google secret
  const meGoogle = await app.request('/api/auth/me', {}, {
    DB: db,
    ALLOW_DEMO_TOOLS: 'false',
    GOOGLE_CLIENT_ID: 'cid',
    GOOGLE_CLIENT_SECRET: 'csec',
  });
  assert.deepEqual(await meGoogle.json(), {
    user: null,
    demoToolsEnabled: false,
    googleOAuthEnabled: true,
  });

  // Chặn /api/auth/demo khi ALLOW_DEMO_TOOLS = 'false'
  const demoBlocked = await app.request('/api/auth/demo', { method: 'POST' }, { DB: db, ALLOW_DEMO_TOOLS: 'false' });
  assert.equal(demoBlocked.status, 403);

  // Cho phép /api/auth/demo khi ALLOW_DEMO_TOOLS = 'true'
  const demoOk = await app.request('/api/auth/demo', { method: 'POST' }, {
    DB: db,
    ALLOW_DEMO_TOOLS: 'true',
    SESSION_SECRET: 'local-secret',
  });
  assert.equal(demoOk.status, 200);
  const demoCookies = extractCookies(demoOk);
  assert.ok(demoCookies.map.soil_session);
  assert.ok(demoCookies.list.some((c) => c.includes('soil_session=') && c.includes('HttpOnly')));

  // Dùng cookie gọi /api/auth/me
  const meAuthed = await app.request('/api/auth/me', {
    headers: { Cookie: demoCookies.header },
  }, { DB: db, ALLOW_DEMO_TOOLS: 'true', SESSION_SECRET: 'local-secret' });
  assert.equal(meAuthed.status, 200);
  const meData = await meAuthed.json();
  assert.equal(meData.user.id, 'demo-minhanh');
  assert.equal(meData.user.pointsBalance, 3000);
  assert.equal(meData.user.points.length, 1);
  assert.deepEqual(meData.user.favorites, []);
  assert.equal('google_sub' in meData.user, false);

  // Đăng xuất xóa cookie
  const logoutRes = await app.request('/api/auth/logout', { method: 'POST' }, {});
  assert.equal(logoutRes.status, 200);
  const logoutCookies = extractCookies(logoutRes);
  assert.ok(logoutCookies.list.some((c) => c.includes('soil_session=') && c.includes('Max-Age=0')));
});

test('Google OAuth 2.0 PKCE start -> callback: user mới, ADMIN_EMAILS & liên kết google_sub', async () => {
  const db = openTestDb();
  const env = {
    DB: db,
    ALLOW_DEMO_TOOLS: 'false',
    SESSION_SECRET: 'prod-secret-key-at-least-32-chars!!',
    GOOGLE_CLIENT_ID: 'google-client-id',
    GOOGLE_CLIENT_SECRET: 'google-client-secret',
    ADMIN_EMAILS: 'admin@soilsach.vn, boss@soilsach.vn',
  };

  // Thiếu secret trả 503
  const missingStart = await app.request('/api/auth/google/start', {}, { DB: db });
  assert.equal(missingStart.status, 503);

  // Start flow -> 302 + cookie soil_oauth + PKCE S256
  const startRes = await app.request('/api/auth/google/start?returnTo=/tai-khoan', {}, env);
  assert.equal(startRes.status, 302);
  const location = new URL(startRes.headers.get('location'));
  assert.equal(location.origin + location.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(location.searchParams.get('code_challenge_method'), 'S256');
  const state = location.searchParams.get('state');
  const challenge = location.searchParams.get('code_challenge');
  assert.ok(state && challenge);

  const startCookies = extractCookies(startRes);
  assert.ok(startCookies.map.soil_oauth);

  // Mock Google token + userinfo endpoints
  const origFetch = globalThis.fetch;
  try {
    let capturedVerifier = '';
    let mockProfile = {
      sub: 'g-sub-admin-1',
      email: 'Admin@SoilSach.vn',
      email_verified: true,
      name: 'Quản Trị Viên',
      given_name: 'Admin',
      picture: 'https://lh3.googleusercontent.com/a/avatar',
    };

    globalThis.fetch = async (url, init) => {
      if (String(url) === 'https://oauth2.googleapis.com/token') {
        const params = new URLSearchParams(init.body.toString());
        capturedVerifier = params.get('code_verifier');
        return new Response(JSON.stringify({ access_token: 'mock-access-token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (String(url) === 'https://openidconnect.googleapis.com/v1/userinfo') {
        return new Response(JSON.stringify(mockProfile), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    // State sai -> redirect /?auth_error=google
    const badState = await app.request('/api/auth/google/callback?code=c1&state=wrong', {
      headers: { Cookie: startCookies.header },
    }, env);
    assert.equal(badState.status, 302);
    assert.equal(badState.headers.get('location'), '/?auth_error=google');

    // email_verified: false -> redirect /?auth_error=google và không cấp soil_session
    const unverifiedOrig = mockProfile;
    mockProfile = { ...mockProfile, email_verified: false };
    const unverifiedRes = await app.request(`/api/auth/google/callback?code=c-unverified&state=${state}`, {
      headers: { Cookie: startCookies.header },
    }, env);
    assert.equal(unverifiedRes.status, 302);
    assert.equal(unverifiedRes.headers.get('location'), '/?auth_error=google');
    assert.equal(extractCookies(unverifiedRes).map.soil_session, undefined);
    mockProfile = unverifiedOrig;

    // Callback thành công cho user mới khớp ADMIN_EMAILS
    const cbRes = await app.request(`/api/auth/google/callback?code=auth-code&state=${state}`, {
      headers: { Cookie: startCookies.header },
    }, env);
    assert.equal(cbRes.status, 302);
    assert.equal(cbRes.headers.get('location'), '/tai-khoan');
    assert.equal(await pkceChallenge(capturedVerifier), challenge);

    const cbCookies = extractCookies(cbRes);
    assert.ok(cbCookies.map.soil_session);

    const meAdmin = await app.request('/api/auth/me', {
      headers: { Cookie: `soil_session=${cbCookies.map.soil_session}` },
    }, env);
    const adminPayload = await meAdmin.json();
    assert.equal(adminPayload.user.email, 'admin@soilsach.vn');
    assert.equal(adminPayload.user.role, 'admin');

    // Liên kết google_sub khi email trùng user sẵn có (ngocdiep@demo.soilsach)
    const start2 = await app.request('/api/auth/google/start', {}, env);
    const state2 = new URL(start2.headers.get('location')).searchParams.get('state');
    const cookies2 = extractCookies(start2);

    mockProfile = {
      sub: 'g-sub-ngocdiep',
      email: 'ngocdiep@demo.soilsach',
      email_verified: true,
      name: 'Hồ Ngọc Diệp',
    };

    const cb2 = await app.request(`/api/auth/google/callback?code=c2&state=${state2}`, {
      headers: { Cookie: cookies2.header },
    }, env);
    assert.equal(cb2.status, 302);
    assert.equal(cb2.headers.get('location'), '/');

    const row = db.raw.prepare("SELECT id, google_sub, role FROM users WHERE email = 'ngocdiep@demo.soilsach'").get();
    assert.equal(row.id, 'demo-ngocdiep');
    assert.equal(row.google_sub, 'g-sub-ngocdiep');
    assert.equal(row.role, 'user');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Account API: profile (401/409/200), addresses (>3 -> 400, 200), favorites (404/200)', async () => {
  const db = openTestDb();
  const env = { DB: db, ALLOW_DEMO_TOOLS: 'true', SESSION_SECRET: 'test-secret' };

  // 401 khi chưa đăng nhập
  const unauth = await app.request('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: 'Test' }),
  }, env);
  assert.equal(unauth.status, 401);

  // Đăng nhập demo-minhanh
  const loginRes = await app.request('/api/auth/demo', { method: 'POST' }, env);
  const { header: cookie } = extractCookies(loginRes);

  // 409 khi trùng username với user khác (ngocdiep)
  const conflict = await app.request('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Nguyễn Minh Anh',
      displayName: 'Minh Anh',
      username: 'ngocdiep',
    }),
  }, env);
  assert.equal(conflict.status, 409);

  // 400 nếu avatar không hợp lệ hoặc thuộc user khác
  const badAvatar = await app.request('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      avatar: 'data:image/png;base64,AAA',
    }),
  }, env);
  assert.equal(badAvatar.status, 400);

  const otherAvatar = await app.request('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      avatar: '/api/media/avatars/other-user/x.png',
    }),
  }, env);
  assert.equal(otherAvatar.status, 400);

  // 400 nếu username chứa '..'
  const badUsername = await app.request('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      username: 'a..b',
    }),
  }, env);
  assert.equal(badUsername.status, 400);

  // 200 cập nhật sạch
  const okProfile = await app.request('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Nguyễn Minh Anh',
      displayName: 'Minh Anh Đọc Sách',
      username: 'minh.anh-99',
      bio: 'Thích đọc văn học kinh điển.',
      favCategories: ['Tình cảm', 'Văn học kinh điển'],
      phone: '+84 912 345 678',
      publicShelf: true,
      avatar: '/api/media/avatars/demo-minhanh/pic.webp',
    }),
  }, env);
  assert.equal(okProfile.status, 200);
  const pData = await okProfile.json();
  assert.equal(pData.user.displayName, 'Minh Anh Đọc Sách');
  assert.equal(pData.user.username, 'minh.anh-99');
  assert.equal(pData.user.phone, '0912345678');
  assert.equal(pData.user.publicShelf, true);
  assert.deepEqual(pData.user.favCategories, ['Tình cảm', 'Văn học kinh điển']);

  // Addresses: >3 báo 400
  const baseAddr = { name: 'Minh Anh', phone: '0912345678', province: 'TP.HCM', district: 'Q1', ward: 'P1', address: '123 Lê Lợi' };
  const tooMany = await app.request('/api/account/addresses', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      addresses: [
        { ...baseAddr, id: 'a1', isDefault: true },
        { ...baseAddr, id: 'a2', isDefault: false },
        { ...baseAddr, id: 'a3', isDefault: false },
        { ...baseAddr, id: 'a4', isDefault: false },
      ],
    }),
  }, env);
  assert.equal(tooMany.status, 400);

  // Addresses: thiếu mặc định báo 400
  const noDefault = await app.request('/api/account/addresses', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ addresses: [{ ...baseAddr, id: 'a1', isDefault: false }] }),
  }, env);
  assert.equal(noDefault.status, 400);

  // Addresses: 200
  const okAddr = await app.request('/api/account/addresses', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ addresses: [{ ...baseAddr, id: 'a1', isDefault: true }] }),
  }, env);
  assert.equal(okAddr.status, 200);
  assert.equal((await okAddr.json()).addresses.length, 1);

  // Favorites: 404 với SKU không tồn tại
  const favMissing = await app.request('/api/account/favorites/SOIL-999', {
    method: 'POST',
    headers: { Cookie: cookie },
  }, env);
  assert.equal(favMissing.status, 404);

  // Favorites: toggle thêm và bỏ
  const favAdd = await app.request('/api/account/favorites/SOIL-001', {
    method: 'POST',
    headers: { Cookie: cookie },
  }, env);
  assert.equal(favAdd.status, 200);
  assert.deepEqual(await favAdd.json(), { favorites: ['SOIL-001'] });

  const favRemove = await app.request('/api/account/favorites/SOIL-001', {
    method: 'POST',
    headers: { Cookie: cookie },
  }, env);
  assert.equal(favRemove.status, 200);
  assert.deepEqual(await favRemove.json(), { favorites: [] });
});
