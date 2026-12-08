import { Hono } from 'hono';
import { CATEGORIES } from '../../shared/constants.js';
import { isValidPhone, normalizePhone } from '../../shared/rules.js';
import { nowIso } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { loadUserById, requireAuth } from '../lib/session.js';
import { loadFullUserPayload } from './auth.js';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const VALID_CATEGORIES = new Set(CATEGORIES.map((c) => c.name));

function isSafeMediaAvatar(val, userId) {
  return (
    val === '' ||
    (val.startsWith(`/api/media/avatars/${userId}/`) && !val.includes('..') && !/[\\?#\s%]/.test(val))
  );
}

const accountRoutes = new Hono();
accountRoutes.use('*', requireAuth);

accountRoutes.patch('/profile', async (c) => {
  const user = c.get('user');
  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const fieldErrors = {};

  const name = typeof body.name === 'string' ? body.name.trim() : user.name;
  if (!name || name.length > 80) fieldErrors.name = 'Vui lòng nhập họ và tên (tối đa 80 ký tự).';

  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : user.displayName;
  if (displayName.length < 2 || displayName.length > 40) {
    fieldErrors.displayName = 'Tên hiển thị cần từ 2 đến 40 ký tự.';
  }

  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : user.username;
  if (!USERNAME_RE.test(username) || username.includes('..')) {
    fieldErrors.username = 'Tên đăng nhập chỉ gồm chữ thường, số, ., _, - (3–30 ký tự).';
  }

  const bio = typeof body.bio === 'string' ? body.bio : user.bio;
  if (bio.length > 150) fieldErrors.bio = 'Giới thiệu tối đa 150 ký tự.';

  let favCategories = user.favCategories;
  if (body.favCategories !== undefined) {
    if (!Array.isArray(body.favCategories)) {
      fieldErrors.favCategories = 'Danh sách thể loại yêu thích không hợp lệ.';
    } else {
      const unique = [...new Set(body.favCategories.filter((x) => typeof x === 'string'))];
      if (unique.length > 3 || unique.some((x) => !VALID_CATEGORIES.has(x))) {
        fieldErrors.favCategories = 'Chọn tối đa 3 thể loại hợp lệ.';
      } else {
        favCategories = unique;
      }
    }
  }

  let phone = user.phone;
  if (body.phone !== undefined) {
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (rawPhone && !isValidPhone(rawPhone)) {
      fieldErrors.phone = 'Số điện thoại chưa đúng định dạng.';
    } else {
      phone = rawPhone ? normalizePhone(rawPhone) : '';
    }
  }

  const publicShelf = body.publicShelf !== undefined ? Boolean(body.publicShelf) : user.publicShelf;

  let avatar = user.avatar;
  if (body.avatar !== undefined) {
    if (typeof body.avatar !== 'string') {
      fieldErrors.avatar = 'Đường dẫn ảnh đại diện không hợp lệ.';
    } else {
      const nextAvatar = body.avatar.trim();
      if (nextAvatar !== user.avatar && !isSafeMediaAvatar(nextAvatar, user.id)) {
        fieldErrors.avatar = 'Ảnh đại diện chỉ hỗ trợ xóa ảnh hoặc ảnh tải lên hệ thống.';
      } else {
        avatar = nextAvatar;
      }
    }
  }

  if (Object.keys(fieldErrors).length) {
    return jsonError(c, 400, 'Thông tin hồ sơ chưa hợp lệ.', fieldErrors);
  }

  const conflict = await c.env.DB
    .prepare('SELECT id FROM users WHERE username = ? AND id != ? LIMIT 1')
    .bind(username, user.id)
    .first();
  if (conflict) {
    const msg = 'Tên đăng nhập này đã có người dùng. Bạn thử tên khác nhé.';
    return jsonError(c, 409, msg, { username: msg });
  }

  await c.env.DB
    .prepare(
      `UPDATE users
       SET name = ?, display_name = ?, username = ?, bio = ?, fav_categories_json = ?,
           phone = ?, public_shelf = ?, avatar_url = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      name,
      displayName,
      username,
      bio,
      JSON.stringify(favCategories),
      phone,
      publicShelf ? 1 : 0,
      avatar,
      nowIso(),
      user.id
    )
    .run();

  const updatedBase = await loadUserById(c.env.DB, user.id);
  const fullUser = await loadFullUserPayload(c.env.DB, updatedBase);
  return c.json({ user: fullUser });
});

accountRoutes.put('/addresses', async (c) => {
  const user = c.get('user');
  const body = await readJson(c);
  if (!body || !Array.isArray(body.addresses)) {
    return jsonError(c, 400, 'Danh sách địa chỉ không hợp lệ.');
  }
  if (body.addresses.length > 3) {
    return jsonError(c, 400, 'Chỉ được lưu tối đa 3 địa chỉ giao hàng.');
  }

  const clean = [];
  for (const item of body.addresses) {
    if (!item || typeof item !== 'object') {
      return jsonError(c, 400, 'Thông tin địa chỉ không hợp lệ.');
    }
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const rawPhone = typeof item.phone === 'string' ? item.phone.trim() : '';
    const province = typeof item.province === 'string' ? item.province.trim() : '';
    const district = typeof item.district === 'string' ? item.district.trim() : '';
    const ward = typeof item.ward === 'string' ? item.ward.trim() : '';
    const address = typeof item.address === 'string' ? item.address.trim() : '';
    if (!name || !isValidPhone(rawPhone) || !province || !address) {
      return jsonError(c, 400, 'Mỗi địa chỉ cần đủ họ tên, số điện thoại hợp lệ, tỉnh/thành phố và địa chỉ cụ thể.');
    }
    clean.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 40) : `a-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 80),
      phone: normalizePhone(rawPhone),
      province: province.slice(0, 80),
      district: district.slice(0, 80),
      ward: ward.slice(0, 80),
      address: address.slice(0, 200),
      isDefault: Boolean(item.isDefault),
    });
  }

  if (clean.length > 0 && clean.filter((a) => a.isDefault).length !== 1) {
    return jsonError(c, 400, 'Vui lòng chọn đúng 1 địa chỉ mặc định.');
  }

  await c.env.DB
    .prepare('UPDATE users SET addresses_json = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(clean), nowIso(), user.id)
    .run();

  return c.json({ addresses: clean });
});

accountRoutes.post('/favorites/:sku', async (c) => {
  const user = c.get('user');
  const sku = c.req.param('sku');
  const book = await c.env.DB.prepare('SELECT sku, hidden FROM books WHERE sku = ?').bind(sku).first();
  if (!book) {
    return jsonError(c, 404, 'Không tìm thấy sách.');
  }

  const existing = await c.env.DB
    .prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND book_sku = ?')
    .bind(user.id, sku)
    .first();

  if (existing) {
    await c.env.DB
      .prepare('DELETE FROM user_favorites WHERE user_id = ? AND book_sku = ?')
      .bind(user.id, sku)
      .run();
  } else {
    if (book.hidden) return jsonError(c, 404, 'Không tìm thấy sách.');
    await c.env.DB
      .prepare('INSERT OR IGNORE INTO user_favorites (user_id, book_sku, created_at) VALUES (?, ?, ?)')
      .bind(user.id, sku, nowIso())
      .run();
  }

  const favRes = await c.env.DB
    .prepare('SELECT book_sku FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC')
    .bind(user.id)
    .all();

  return c.json({ favorites: (favRes?.results || []).map((r) => r.book_sku) });
});

export default accountRoutes;
