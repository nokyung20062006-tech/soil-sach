import { Hono } from 'hono';
import { BUYBACK_STATUS, CATEGORIES, CONDITIONS, POINT_LIFETIME_MONTHS } from '../../shared/constants.js';
import { calcContentPoints, normalize, slugify } from '../../shared/rules.js';
import { bumpSyncStmts, nextCounter, nowIso, parseJson } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { requireAdmin } from '../lib/session.js';
import { mapBookRow } from './books.js';
import { mapBuybackRow, transitionBuybackStatus } from './buybacks.js';
import { POST_SELECT_SQL, loadMappedPost, mapPostRow } from './community.js';
import { ORDER_STATUS_KEYS, fetchItemsByOrderCodes, mapOrderRow } from './orders.js';
import { addMonthsIso, moderateReview } from './reviews.js';

const VALID_BUYBACK_STATUS = new Set(Object.values(BUYBACK_STATUS));
const VALID_REVIEW_STATUS = new Set(['pending', 'approved', 'rejected']);
const VALID_POST_FILTER = new Set(['published', 'pending', 'hidden']);
const VALID_POST_STATUS = new Set(['published', 'hidden']);
const VALID_CONTACT_STATUS = new Set(['new', 'resolved']);
const STATS_DAYS = [7, 14, 30, 90];

function parseStatsDays(val) {
  if (val === undefined || val === '') return 30;
  const n = Number(val);
  if (!Number.isFinite(n)) return 30;
  return STATS_DAYS.reduce((best, d) => (Math.abs(d - n) < Math.abs(best - n) ? d : best), 30);
}

function parseOrderStatus(val) {
  if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val < ORDER_STATUS_KEYS.length) {
    return ORDER_STATUS_KEYS[val];
  }
  if (typeof val === 'string') {
    const clean = val.trim();
    if (/^\d+$/.test(clean)) {
      const idx = Number(clean);
      if (idx >= 0 && idx < ORDER_STATUS_KEYS.length) return ORDER_STATUS_KEYS[idx];
    }
    if (ORDER_STATUS_KEYS.includes(clean)) return clean;
  }
  return null;
}

const mapContactRow = (row) => ({
  id: row.id,
  userId: row.user_id || null,
  name: row.name,
  contact: row.contact,
  topic: row.topic,
  orderCode: row.order_code || '',
  message: row.message,
  status: row.status || 'new',
  createdAt: row.created_at,
});

const mapAdminReviewRow = (row) => ({
  id: row.id,
  bookSku: row.book_sku,
  bookSlug: row.book_slug || '',
  bookTitle: row.book_title || row.book_sku,
  userId: row.user_id,
  displayName: row.display_name || '',
  username: row.username || '',
  avatarUrl: row.avatar_url || '',
  rating: Number(row.rating),
  body: row.body || '',
  images: parseJson(row.images_json, []),
  status: row.status,
  verifiedBuyer: Boolean(row.verified_buyer),
  pointsAwarded: Number(row.points_awarded ?? 0),
  helpfulCount: Number(row.helpful_count ?? 0),
  reviewedAt: row.reviewed_at || null,
  createdAt: row.created_at,
});

const mapAdminPostRow = (row) => ({
  ...mapPostRow(row, false),
  pointsAwarded: Number(row.points_awarded ?? 0),
});

const adminRoutes = new Hono();
adminRoutes.use('*', requireAdmin);

adminRoutes.get('/orders', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const rawStatus = (c.req.query('status') || '').trim();
  let statusFilter = null;
  if (rawStatus !== '') {
    statusFilter = parseOrderStatus(rawStatus);
    if (!statusFilter) return jsonError(c, 400, 'Trạng thái đơn hàng không hợp lệ (0..6).');
  }

  // ponytail: thêm phân trang khi dữ liệu lớn
  const sql = statusFilter
    ? 'SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC, rowid DESC LIMIT 200'
    : 'SELECT * FROM orders ORDER BY created_at DESC, rowid DESC LIMIT 200';
  const stmt = c.env.DB.prepare(sql);
  const res = await (statusFilter ? stmt.bind(statusFilter) : stmt).all();
  const rows = res?.results || [];
  const itemsByCode = await fetchItemsByOrderCodes(
    c.env.DB,
    rows.map((r) => r.code)
  );
  return c.json({ orders: rows.map((row) => mapOrderRow(row, itemsByCode.get(row.code) || [], false)) });
});

adminRoutes.get('/buybacks', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const statusFilter = (c.req.query('status') || '').trim();
  if (statusFilter && !VALID_BUYBACK_STATUS.has(statusFilter)) {
    return jsonError(c, 400, 'Bộ lọc trạng thái thu mua không hợp lệ.');
  }

  // ponytail: thêm phân trang khi dữ liệu lớn
  const sql = `
    SELECT br.*, u.display_name AS seller_display_name, u.username AS seller_username,
           u.email AS seller_email, u.phone AS seller_phone
    FROM buyback_requests br
    JOIN users u ON u.id = br.user_id
    ${statusFilter ? 'WHERE br.status = ?' : ''}
    ORDER BY br.created_at DESC, br.rowid DESC
    LIMIT 200
  `;
  const stmt = c.env.DB.prepare(sql);
  const res = await (statusFilter ? stmt.bind(statusFilter) : stmt).all();
  const requests = (res?.results || []).map((row) => ({
    ...mapBuybackRow(row),
    seller: {
      id: row.user_id,
      displayName: row.seller_display_name || '',
      username: row.seller_username || '',
      email: row.seller_email || '',
      phone: row.seller_phone || '',
    },
  }));
  return c.json({ requests });
});

adminRoutes.get('/reviews', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const statusFilter = (c.req.query('status') || '').trim();
  if (statusFilter && !VALID_REVIEW_STATUS.has(statusFilter)) {
    return jsonError(c, 400, 'Bộ lọc trạng thái đánh giá không hợp lệ.');
  }

  // ponytail: thêm phân trang khi dữ liệu lớn
  const sql = `
    SELECT r.*, b.slug AS book_slug, b.title AS book_title,
           u.display_name, u.username, u.avatar_url
    FROM book_reviews r
    LEFT JOIN books b ON b.sku = r.book_sku
    LEFT JOIN users u ON u.id = r.user_id
    ${statusFilter ? 'WHERE r.status = ?' : ''}
    ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC, r.rowid DESC
    LIMIT 200
  `;
  const stmt = c.env.DB.prepare(sql);
  const res = await (statusFilter ? stmt.bind(statusFilter) : stmt).all();
  return c.json({ reviews: (res?.results || []).map(mapAdminReviewRow) });
});

adminRoutes.get('/community/posts', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const statusFilter = (c.req.query('status') || '').trim();
  if (statusFilter && !VALID_POST_FILTER.has(statusFilter)) {
    return jsonError(c, 400, 'Bộ lọc trạng thái bài viết không hợp lệ.');
  }

  // ponytail: thêm phân trang khi dữ liệu lớn
  const sql = `
    ${POST_SELECT_SQL}
    ${statusFilter ? 'WHERE p.status = ?' : ''}
    ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.pinned DESC, p.created_at DESC
    LIMIT 200
  `;
  const stmt = c.env.DB.prepare(sql);
  const res = await (statusFilter ? stmt.bind(statusFilter) : stmt).all();
  return c.json({ posts: (res?.results || []).map(mapAdminPostRow) });
});

adminRoutes.post('/orders/:code/status', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const code = c.req.param('code').trim().toUpperCase();
  const row = await c.env.DB.prepare('SELECT * FROM orders WHERE UPPER(code) = ? LIMIT 1').bind(code).first();
  if (!row) return jsonError(c, 404, 'Không tìm thấy đơn hàng.');

  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  let nextStatus = row.status;
  if (body.status !== undefined) {
    nextStatus = parseOrderStatus(body.status);
    if (!nextStatus) return jsonError(c, 400, 'Trạng thái đơn hàng không hợp lệ (0..6).');
  }
  if (row.status === 'cancelled' && nextStatus !== 'cancelled') {
    return jsonError(c, 409, 'Đơn hàng đã hủy không thể đổi trạng thái.');
  }

  let paymentConfirmed = Number(row.payment_confirmed);
  if (body.paymentConfirmed !== undefined) {
    if (typeof body.paymentConfirmed !== 'boolean') {
      return jsonError(c, 400, 'Giá trị paymentConfirmed không hợp lệ.');
    }
    paymentConfirmed = body.paymentConfirmed ? 1 : 0;
  }

  let cancelReason = row.cancel_reason || '';
  if (body.cancelReason !== undefined) {
    if (typeof body.cancelReason !== 'string') {
      return jsonError(c, 400, 'Lý do hủy đơn không hợp lệ.');
    }
    cancelReason = body.cancelReason.trim().slice(0, 300);
  }

  if (body.status === undefined && body.paymentConfirmed === undefined && body.cancelReason === undefined) {
    return jsonError(c, 400, 'Vui lòng cung cấp thông tin cần cập nhật.');
  }

  const now = nowIso();
  const isCancelling = row.status !== 'cancelled' && nextStatus === 'cancelled';
  const pointsToRefund = isCancelling && row.user_id ? Number(row.points_used || 0) : 0;
  const stmts = [];

  if (isCancelling) {
    stmts.push(
      c.env.DB
        .prepare(
          `UPDATE books SET available = 1, updated_at = ?
           WHERE sku IN (SELECT book_sku FROM order_items WHERE order_code = ?)
             AND (SELECT status FROM orders WHERE code = ?) != 'cancelled'`
        )
        .bind(now, row.code, row.code)
    );
    if (pointsToRefund > 0) {
      stmts.push(
        c.env.DB
          .prepare(
            `UPDATE users SET points_balance = points_balance + ?, updated_at = ?
             WHERE id = ? AND (SELECT status FROM orders WHERE code = ?) != 'cancelled'`
          )
          .bind(pointsToRefund, now, row.user_id, row.code),
        c.env.DB
          .prepare(
            `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
             SELECT ?, ?, ?, ?, 'admin', ?, NULL, ?
             WHERE (SELECT status FROM orders WHERE code = ?) != 'cancelled'`
          )
          .bind(
            crypto.randomUUID(),
            row.user_id,
            pointsToRefund,
            `Hoàn Điểm Xanh do hủy đơn ${row.code}`,
            row.code,
            now,
            row.code
          )
      );
    }
  }

  const guardNotCancelled = isCancelling || nextStatus !== 'cancelled';
  stmts.push(
    c.env.DB
      .prepare(
        `UPDATE orders SET status = ?, payment_confirmed = ?, cancel_reason = ?, updated_at = ? WHERE code = ?${guardNotCancelled ? " AND status != 'cancelled'" : ''}`
      )
      .bind(nextStatus, paymentConfirmed, cancelReason, now, row.code)
  );

  stmts.push(...bumpSyncStmts(c.env.DB, isCancelling ? ['books', 'orders'] : ['orders'], now));
  await c.env.DB.batch(stmts);

  const updated = await c.env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(row.code).first();
  const itemsByCode = await fetchItemsByOrderCodes(c.env.DB, [row.code]);
  return c.json({ order: mapOrderRow(updated, itemsByCode.get(row.code) || [], false) });
});

adminRoutes.post('/buybacks/:id/status', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const body = await readJson(c);
  if (!body || typeof body.status !== 'string' || !body.status.trim()) {
    return jsonError(c, 400, 'Vui lòng cung cấp trạng thái thu mua hợp lệ.');
  }
  try {
    const request = await transitionBuybackStatus(c.env.DB, c.req.param('id').trim(), body.status.trim(), {
      offerPoints: body.offerPoints,
      cancelReason: body.cancelReason,
    });
    return c.json({ request });
  } catch (err) {
    if (err.status) return jsonError(c, err.status, err.message);
    throw err;
  }
});

adminRoutes.post('/reviews/:id/moderate', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const body = await readJson(c);
  const rawDecision = body?.decision ?? body?.status;
  const decision = typeof rawDecision === 'string' ? rawDecision.trim() : '';
  try {
    const review = await moderateReview(c.env.DB, c.req.param('id').trim(), decision);
    return c.json({ review });
  } catch (err) {
    if (err.status) return jsonError(c, err.status, err.message);
    throw err;
  }
});

adminRoutes.post('/community/posts/:id/moderate', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const id = c.req.param('id').trim();
  const row = await c.env.DB
    .prepare('SELECT id, user_id, body, images_json, status, pinned, points_awarded FROM community_posts WHERE id = ? LIMIT 1')
    .bind(id)
    .first();
  if (!row) return jsonError(c, 404, 'Không tìm thấy bài đăng.');

  const body = await readJson(c);
  if (!body || (body.status === undefined && body.pinned === undefined)) {
    return jsonError(c, 400, 'Vui lòng cung cấp status hoặc pinned.');
  }

  let nextStatus = row.status;
  if (body.status !== undefined) {
    const clean = typeof body.status === 'string' ? body.status.trim() : '';
    if (!VALID_POST_STATUS.has(clean)) {
      return jsonError(c, 400, 'Trạng thái bài viết chỉ nhận published hoặc hidden.');
    }
    nextStatus = clean;
  }

  if (nextStatus !== 'published' && (body.pinned === true || body.pinned === 1)) {
    return jsonError(c, 409, 'Chỉ có thể ghim bài viết đã được duyệt đăng.');
  }

  let nextPinned = Number(row.pinned);
  if (body.pinned !== undefined) {
    if (body.pinned === 0 || body.pinned === 1) {
      nextPinned = body.pinned;
    } else if (typeof body.pinned === 'boolean') {
      nextPinned = body.pinned ? 1 : 0;
    } else {
      return jsonError(c, 400, 'Giá trị pinned không hợp lệ.');
    }
  } else if (nextStatus === 'hidden') {
    nextPinned = 0;
  }

  const now = nowIso();
  const shouldConsiderReward =
    nextStatus === 'published' && row.status === 'pending' && Number(row.points_awarded || 0) === 0;
  const awardPoints = shouldConsiderReward ? calcContentPoints(row.body, parseJson(row.images_json, [])) : 0;

  if (awardPoints > 0) {
    const expiresAt = addMonthsIso(now, POINT_LIFETIME_MONTHS);
    try {
      await c.env.DB.batch([
        c.env.DB
          .prepare(
            `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
             SELECT ?, ?, ?, ?, 'community_post', ?, ?, ?
             WHERE EXISTS (SELECT 1 FROM community_posts WHERE id = ? AND status = 'pending' AND points_awarded = 0)`
          )
          .bind(
            crypto.randomUUID(),
            row.user_id,
            awardPoints,
            'Bài viết cộng đồng được duyệt',
            row.id,
            expiresAt,
            now,
            id
          ),
        c.env.DB
          .prepare(
            `UPDATE users SET points_balance = points_balance + ?, updated_at = ?
             WHERE id = ? AND EXISTS (SELECT 1 FROM community_posts WHERE id = ? AND status = 'pending' AND points_awarded = 0)`
          )
          .bind(awardPoints, now, row.user_id, id),
        c.env.DB
          .prepare(
            `UPDATE community_posts SET status = ?, pinned = ?, points_awarded = ?
             WHERE id = ? AND status = 'pending' AND points_awarded = 0`
          )
          .bind(nextStatus, nextPinned, awardPoints, id),
        ...bumpSyncStmts(c.env.DB, ['community'], now),
      ]);
    } catch (err) {
      const msg = `${err?.message || ''} ${err?.errstr || ''}`;
      if (/SQLITE_CONSTRAINT|constraint failed/i.test(msg)) {
        return jsonError(c, 409, 'Bài viết này đã được cộng Điểm Xanh trước đó.');
      }
      throw err;
    }
  } else {
    await c.env.DB.batch([
      c.env.DB
        .prepare('UPDATE community_posts SET status = ?, pinned = ? WHERE id = ?')
        .bind(nextStatus, nextPinned, id),
      ...bumpSyncStmts(c.env.DB, ['community'], now),
    ]);
  }

  const [post, awardedRow] = await Promise.all([
    loadMappedPost(c.env.DB, id, c.get('user')),
    c.env.DB.prepare('SELECT points_awarded FROM community_posts WHERE id = ?').bind(id).first(),
  ]);
  return c.json({ post: { ...post, pointsAwarded: Number(awardedRow?.points_awarded ?? 0) } });
});

adminRoutes.get('/contact', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const statusFilter = (c.req.query('status') || '').trim();
  if (statusFilter && !VALID_CONTACT_STATUS.has(statusFilter)) {
    return jsonError(c, 400, 'Bộ lọc trạng thái liên hệ không hợp lệ.');
  }
  // ponytail: thêm phân trang khi dữ liệu lớn
  const sql = statusFilter
    ? 'SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC, rowid DESC LIMIT 200'
    : 'SELECT * FROM contact_messages ORDER BY created_at DESC, rowid DESC LIMIT 200';
  const stmt = c.env.DB.prepare(sql);
  const res = await (statusFilter ? stmt.bind(statusFilter) : stmt).all();
  return c.json({ messages: (res?.results || []).map(mapContactRow) });
});

adminRoutes.patch('/contact/:id', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const id = c.req.param('id').trim();
  const body = await readJson(c);
  const status = typeof body?.status === 'string' ? body.status.trim() : '';
  if (!VALID_CONTACT_STATUS.has(status)) {
    return jsonError(c, 400, 'Trạng thái liên hệ chỉ nhận new hoặc resolved.');
  }

  const existing = await c.env.DB.prepare('SELECT * FROM contact_messages WHERE id = ? LIMIT 1').bind(id).first();
  if (!existing) return jsonError(c, 404, 'Không tìm thấy tin nhắn liên hệ.');

  await c.env.DB.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').bind(status, existing.id).run();
  const updated = await c.env.DB.prepare('SELECT * FROM contact_messages WHERE id = ?').bind(existing.id).first();
  return c.json({ contact: mapContactRow(updated) });
});

// ---- Kho sách (T18): không có DELETE, chỉ ẩn/hiện (hidden) và đánh dấu ĐÃ BÁN (available) ----
const CATEGORY_NAMES = new Set(CATEGORIES.map((c) => c.name));
const CONDITION_NAMES = new Set(CONDITIONS.map((c) => c.name));
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PHOTO_RE = /^\/api\/media\/books\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\.(jpg|png|webp)$|^\/books\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/;
const CHECKLIST_VALUES = {
  yellowing: ['Không', 'Nhẹ', 'Nhiều'],
  markings: ['Không', 'Có'],
  coverTear: ['Không', 'Có'],
  missingPages: ['Không', 'Có'],
  clearPrint: ['Có', 'Không'],
};
// key payload -> [cột D1, độ dài tối đa]
const BOOK_TEXT = {
  translator: ['translator', 120], publisher: ['publisher', 120], originalTitle: ['original_title', 160],
  authorCountry: ['author_country', 80], language: ['language', 60], pages: ['pages', 20], size: ['size', 80],
  binding: ['binding', 60], flaw: ['flaw', 160], sellerNote: ['seller_note', 1000], priceReason: ['price_reason', 300],
};
const ADMIN_BOOK_SELECT = 'SELECT rowid AS id, * FROM books';
const mapAdminBook = (row) => ({
  ...mapBookRow(row),
  hidden: Boolean(row.hidden),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});
const changesOf = (r) => r?.meta?.changes ?? r?.changes ?? 0;
const vnToday = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

function parseBool(v) {
  if (v === true || v === 1) return 1;
  if (v === false || v === 0) return 0;
  return null;
}

// Trả { data: { cột: giá trị }, errors } — chỉ kiểm field !== undefined (PATCH); POST kiểm bắt buộc riêng.
function validateBookPayload(body, create) {
  const errors = {};
  const data = {};
  const has = (k) => body[k] !== undefined;
  const str = (k, max, required = false) => {
    if (!has(k)) return undefined;
    const v = body[k] == null ? '' : body[k];
    if (typeof v !== 'string') { errors[k] = 'Giá trị không hợp lệ.'; return undefined; }
    const s = v.trim();
    if ((required && !s) || s.length > max) { errors[k] = required && !s ? 'Không được để trống.' : `Tối đa ${max} ký tự.`; return undefined; }
    return s;
  };
  const int = (k, min, max, nullable) => {
    if (!has(k)) return undefined;
    const v = body[k];
    if (nullable && (v === null || v === '')) return null;
    if (!Number.isInteger(v) || v < min || v > max) { errors[k] = `Phải là số nguyên từ ${min} đến ${max}.`; return undefined; }
    return v;
  };

  const title = str('title', 160, true);
  if (title !== undefined) data.title = title;
  const author = str('author', 120, true);
  if (author !== undefined) data.author = author;
  if (has('slug')) {
    const s = typeof body.slug === 'string' ? body.slug.trim() : null;
    if (s === null || (s && (s.length > 120 || !SLUG_RE.test(s)))) errors.slug = 'Slug chỉ gồm chữ thường, số và dấu gạch ngang (tối đa 120 ký tự).';
    else if (s) data.slug = s;
    else if (!create) errors.slug = 'Slug không được để trống.';
  }
  if (has('categories')) {
    const cats = body.categories;
    if (!Array.isArray(cats) || !cats.length || cats.some((x) => !CATEGORY_NAMES.has(x))) errors.categories = 'Chọn ít nhất 1 thể loại hợp lệ.';
    else data.categories_json = JSON.stringify([...new Set(cats)]);
  }
  if (has('condition')) {
    if (!CONDITION_NAMES.has(body.condition)) errors.condition = 'Tình trạng sách không hợp lệ.';
    else data.condition = body.condition;
  }
  const price = int('price', 1, 100000000);
  if (price !== undefined) data.price = price;
  const coverPrice = int('coverPrice', 0, 100000000, true);
  if (coverPrice !== undefined) data.cover_price = coverPrice;
  for (const k of ['available', 'hidden']) {
    if (!has(k)) continue;
    const b = parseBool(body[k]);
    if (b === null) errors[k] = 'Giá trị phải là true/false.';
    else data[k] = b;
  }
  for (const [k, [col, max]] of Object.entries(BOOK_TEXT)) {
    const s = str(k, max);
    if (s !== undefined) data[col] = s;
  }
  const year = str('year', 80);
  if (year !== undefined) {
    const y = year.match(/\b(\d{4})\b/);
    if (year && (!y || Number(y[1]) < 1450 || Number(y[1]) > new Date().getFullYear() + 1)) errors.year = 'Năm xuất bản không hợp lệ.';
    else data.year = year;
  }
  if (has('isbn')) {
    const raw = body.isbn == null ? '' : body.isbn;
    const s = typeof raw === 'string' ? raw.replace(/[-\s]/g, '') : null;
    if (s === null || (s && !/^(\d{9}[\dXx]|\d{13})$/.test(s))) errors.isbn = 'ISBN phải gồm 10 hoặc 13 ký tự.';
    else data.isbn = s || null;
  }
  if (has('checklist')) {
    const cl = body.checklist;
    const ok = cl === null || (typeof cl === 'object' && !Array.isArray(cl)
      && Object.entries(cl).every(([k, v]) => CHECKLIST_VALUES[k]?.includes(v)));
    if (!ok) errors.checklist = 'Bảng kiểm tình trạng không hợp lệ.';
    else data.checklist_json = JSON.stringify(cl && Object.keys(cl).length ? cl : {});
  }
  if (has('listedAt')) {
    const s = typeof body.listedAt === 'string' ? body.listedAt.trim() : null;
    const d = s ? new Date(`${s}T00:00:00Z`) : null;
    const badDate = s && (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== s);
    if (s === null || badDate || (s === '' && !create)) errors.listedAt = 'Ngày lên kệ phải có dạng YYYY-MM-DD.';
    else if (s) data.listed_at = s;
  }
  if (has('photos')) {
    const ph = body.photos;
    if (!Array.isArray(ph) || ph.length > 8 || ph.some((u) => typeof u !== 'string' || u.includes('..') || !PHOTO_RE.test(u))) errors.photos = 'Tối đa 8 ảnh, mỗi ảnh phải là đường dẫn ảnh hợp lệ của cửa hàng.';
    else { data.photos_json = JSON.stringify(ph); data.cover_url = ph[0] || ''; }
  }

  if (create) {
    for (const [k, col] of [['title', 'title'], ['author', 'author'], ['categories', 'categories_json'], ['condition', 'condition'], ['price', 'price']]) {
      if (data[col] === undefined && !errors[k]) errors[k] = 'Bắt buộc nhập.';
    }
    if (!data.slug && !errors.slug && !errors.title && data.title) {
      data.slug = slugify(data.title);
      if (!data.slug) errors.slug = 'Không tạo được slug từ tên sách, vui lòng nhập slug.';
    }
  }
  return { data, errors };
}

const badBook = (c, errors) => jsonError(c, 400, Object.values(errors)[0], errors);

adminRoutes.get('/books', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const status = (c.req.query('status') || '').trim();
  const where = new Map([['', '1'], ['available', 'hidden = 0 AND available = 1'], ['sold', 'available = 0'], ['hidden', 'hidden = 1']]).get(status);
  if (where === undefined) return jsonError(c, 400, 'Bộ lọc trạng thái sách không hợp lệ.');
  // ponytail: phân trang khi kho sách lớn hơn 500
  const res = await c.env.DB.prepare(`${ADMIN_BOOK_SELECT} WHERE ${where} ORDER BY rowid DESC LIMIT 500`).all();
  let books = (res?.results || []).map(mapAdminBook);
  const q = normalize(c.req.query('q') || '').slice(0, 100);
  if (q) {
    books = books.filter((b) => [b.title, b.author, b.sku, b.slug, b.isbn, b.translator, b.publisher].some((f) => normalize(f || '').includes(q)));
  }
  return c.json({ books });
});

adminRoutes.post('/books', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');
  const { data, errors } = validateBookPayload(body, true);
  if (Object.keys(errors).length) return badBook(c, errors);

  const dup = await c.env.DB.prepare('SELECT 1 FROM books WHERE slug = ?').bind(data.slug).first();
  if (dup) return jsonError(c, 409, 'Slug đã tồn tại.', { slug: 'Slug đã tồn tại.' });

  const sku = `SOIL-${String(await nextCounter(c.env.DB, 'book')).padStart(3, '0')}`;
  const now = nowIso();
  const row = {
    available: 1, hidden: 0, listed_at: vnToday(), photos_json: '[]', cover_url: '', checklist_json: '{}', ...data,
    sku, created_at: now, updated_at: now,
  };
  const cols = Object.keys(row);
  try {
    await c.env.DB.batch([
      c.env.DB
        .prepare(`INSERT INTO books (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .bind(...cols.map((k) => row[k] ?? null)),
      ...bumpSyncStmts(c.env.DB, ['books'], now),
    ]);
  } catch (err) {
    if (/UNIQUE|constraint/i.test(`${err?.message} ${err?.errstr}`)) {
      return jsonError(c, 409, 'Slug đã tồn tại.', { slug: 'Slug đã tồn tại.' });
    }
    throw err;
  }
  const created = await c.env.DB.prepare(`${ADMIN_BOOK_SELECT} WHERE sku = ?`).bind(sku).first();
  return c.json({ book: mapAdminBook(created) }, 201);
});

adminRoutes.patch('/books/:sku', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const sku = c.req.param('sku');
  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');
  const existing = await c.env.DB.prepare(`${ADMIN_BOOK_SELECT} WHERE sku = ?`).bind(sku).first();
  if (!existing) return jsonError(c, 404, 'Không tìm thấy sách.');
  const { data, errors } = validateBookPayload(body, false);
  if (Object.keys(errors).length) return badBook(c, errors);
  if (!Object.keys(data).length) return jsonError(c, 400, 'Không có trường hợp lệ nào để cập nhật.');

  if (data.slug && data.slug !== existing.slug) {
    const dup = await c.env.DB.prepare('SELECT 1 FROM books WHERE slug = ? AND sku != ?').bind(data.slug, sku).first();
    if (dup) return jsonError(c, 409, 'Slug đã tồn tại.', { slug: 'Slug đã tồn tại.' });
  }

  const now = nowIso();
  data.updated_at = now;
  const cols = Object.keys(data);
  const reopening = data.available === 1;
  // Mở bán lại: chỉ khi không còn đơn hoạt động chứa cuốn này (atomic trong cùng câu UPDATE).
  const guard = reopening
    ? ` AND NOT EXISTS (SELECT 1 FROM order_items oi JOIN orders o ON o.code = oi.order_code
         WHERE oi.book_sku = books.sku AND o.status NOT IN ('cancelled', 'returned'))`
    : '';
  let results;
  try {
    results = await c.env.DB.batch([
      c.env.DB
        .prepare(`UPDATE books SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE sku = ?${guard}`)
        .bind(...cols.map((k) => data[k]), sku),
      ...bumpSyncStmts(c.env.DB, ['books'], now),
    ]);
  } catch (err) {
    if (/UNIQUE|constraint/i.test(`${err?.message} ${err?.errstr}`)) {
      return jsonError(c, 409, 'Slug đã tồn tại.', { slug: 'Slug đã tồn tại.' });
    }
    throw err;
  }
  if (reopening && changesOf(results[0]) === 0) {
    const active = await c.env.DB
      .prepare(`SELECT o.code FROM order_items oi JOIN orders o ON o.code = oi.order_code
                WHERE oi.book_sku = ? AND o.status NOT IN ('cancelled', 'returned') LIMIT 1`)
      .bind(sku)
      .first();
    return jsonError(c, 409, `Cuốn sách đang nằm trong đơn ${active?.code || 'đang xử lý'}, không thể mở bán lại.`);
  }
  const updated = await c.env.DB.prepare(`${ADMIN_BOOK_SELECT} WHERE sku = ?`).bind(sku).first();
  return c.json({ book: mapAdminBook(updated) });
});

// ---- Thống kê (T19) ----
adminRoutes.get('/stats', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const days = parseStatsDays(c.req.query('days'));
  const todayMs = Date.now() + 7 * 3600 * 1000;
  const dayKeys = Array.from({ length: days }, (_, i) =>
    new Date(todayMs - (days - 1 - i) * 86400000).toISOString().slice(0, 10)
  );
  const cutoff = dayKeys[0];

  const [orderRow, itemsRow, dailyRes, customerRow, inventoryRow, reviewRow, opsRow] = await Promise.all([
    c.env.DB
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
           COALESCE(SUM(CASE WHEN status IN ('pending', 'confirmed', 'preparing', 'shipping') THEN 1 ELSE 0 END), 0) AS active,
           COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled,
           COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) AS revenue,
           COALESCE(SUM(CASE WHEN status != 'cancelled' THEN points_discount ELSE 0 END), 0) AS points_discount
         FROM orders
         WHERE date(created_at, '+7 hours') >= ?`
      )
      .bind(cutoff)
      .first(),
    c.env.DB
      .prepare(
        `SELECT COUNT(*) AS items_sold
         FROM order_items oi
         JOIN orders o ON o.code = oi.order_code
         WHERE o.status != 'cancelled' AND date(o.created_at, '+7 hours') >= ?`
      )
      .bind(cutoff)
      .first(),
    c.env.DB
      .prepare(
        `SELECT date(created_at, '+7 hours') AS day, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
         FROM orders
         WHERE status != 'cancelled' AND date(created_at, '+7 hours') >= ?
         GROUP BY day
         ORDER BY day ASC`
      )
      .bind(cutoff)
      .all(),
    c.env.DB
      .prepare(
        `SELECT
           COUNT(*) AS total_buyers,
           COALESCE(SUM(CASE WHEN cnt = 1 THEN 1 ELSE 0 END), 0) AS new_buyers,
           COALESCE(SUM(CASE WHEN cnt >= 2 THEN 1 ELSE 0 END), 0) AS returning_buyers
         FROM (
           SELECT user_id, COUNT(*) AS cnt
           FROM orders
           WHERE status != 'cancelled' AND user_id IS NOT NULL AND date(created_at, '+7 hours') >= ?
           GROUP BY user_id
         )`
      )
      .bind(cutoff)
      .first(),
    c.env.DB
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN hidden = 0 AND available = 1 THEN 1 ELSE 0 END), 0) AS available,
           COALESCE(SUM(CASE WHEN hidden = 0 AND available = 0 THEN 1 ELSE 0 END), 0) AS sold,
           COALESCE(SUM(CASE WHEN hidden = 1 THEN 1 ELSE 0 END), 0) AS hidden,
           COALESCE(SUM(CASE WHEN hidden = 0 AND available = 1 THEN price ELSE 0 END), 0) AS available_value
         FROM books`
      )
      .first(),
    c.env.DB
      .prepare("SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating FROM book_reviews WHERE status = 'approved'")
      .first(),
    c.env.DB
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM buyback_requests) AS buybacks_total,
           (SELECT COUNT(*) FROM buyback_requests WHERE status NOT IN (?, ?, ?)) AS buybacks_pending,
           (SELECT COUNT(*) FROM community_posts) AS posts_total,
           (SELECT COUNT(*) FROM community_posts WHERE status = 'pending') AS posts_pending,
           (SELECT COUNT(*) FROM contact_messages WHERE status = 'new') AS contacts_new`
      )
      .bind(BUYBACK_STATUS.DONE, BUYBACK_STATUS.REJECTED, BUYBACK_STATUS.CANCELLED)
      .first(),
  ]);

  const totalOrders = Number(orderRow?.total ?? 0);
  const completedOrders = Number(orderRow?.completed ?? 0);
  const cancelledOrders = Number(orderRow?.cancelled ?? 0);
  const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
  const dailyMap = new Map((dailyRes?.results || []).map((r) => [r.day, r]));

  return c.json({
    days,
    orders: {
      total: totalOrders,
      completed: completedOrders,
      active: Number(orderRow?.active ?? 0),
      cancelled: cancelledOrders,
      revenue: Number(orderRow?.revenue ?? 0),
      pointsDiscount: Number(orderRow?.points_discount ?? 0),
      itemsSold: Number(itemsRow?.items_sold ?? 0),
      completionRate: pct(completedOrders, totalOrders),
      cancelRate: pct(cancelledOrders, totalOrders),
    },
    daily: dayKeys.map((date) => {
      const r = dailyMap.get(date);
      return { date, orders: Number(r?.orders ?? 0), revenue: Number(r?.revenue ?? 0) };
    }),
    customers: {
      totalBuyers: Number(customerRow?.total_buyers ?? 0),
      newBuyers: Number(customerRow?.new_buyers ?? 0),
      returningBuyers: Number(customerRow?.returning_buyers ?? 0),
    },
    inventory: {
      total: Number(inventoryRow?.total ?? 0),
      available: Number(inventoryRow?.available ?? 0),
      sold: Number(inventoryRow?.sold ?? 0),
      hidden: Number(inventoryRow?.hidden ?? 0),
      availableValue: Number(inventoryRow?.available_value ?? 0),
    },
    reviews: {
      total: Number(reviewRow?.total ?? 0),
      avgRating: Number(reviewRow?.avg_rating ?? 0),
    },
    operations: {
      buybacksTotal: Number(opsRow?.buybacks_total ?? 0),
      buybacksPending: Number(opsRow?.buybacks_pending ?? 0),
      postsTotal: Number(opsRow?.posts_total ?? 0),
      postsPending: Number(opsRow?.posts_pending ?? 0),
      contactsNew: Number(opsRow?.contacts_new ?? 0),
    },
  });
});

adminRoutes.get('/admins', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const { results } = await c.env.DB
    .prepare("SELECT id, name, email FROM users WHERE role = 'admin' ORDER BY email ASC")
    .all();
  return c.json({ admins: results || [] });
});

adminRoutes.post('/admins', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const body = await readJson(c);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return jsonError(c, 400, 'Vui lòng nhập email hợp lệ.');
  }

  const user = await c.env.DB
    .prepare('SELECT id, name, email, role FROM users WHERE LOWER(email) = ? LIMIT 1')
    .bind(email)
    .first();
  if (!user) {
    return jsonError(c, 404, 'Không tìm thấy tài khoản với email này. Người dùng cần đăng nhập ít nhất một lần trước.');
  }

  if (user.role !== 'admin') {
    await c.env.DB
      .prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?")
      .bind(nowIso(), user.id)
      .run();
  }

  return c.json({
    admin: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
  });
});

adminRoutes.delete('/admins/:id', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const targetId = c.req.param('id').trim();
  const currentUser = c.get('user');
  if (currentUser && targetId === currentUser.id) {
    return jsonError(c, 400, 'Không thể tự gỡ quyền quản trị của chính mình.');
  }

  const result = await c.env.DB
    .prepare("UPDATE users SET role = 'user', updated_at = ? WHERE id = ? AND role = 'admin'")
    .bind(nowIso(), targetId)
    .run();

  if (!result.meta?.changes) {
    return jsonError(c, 404, 'Không tìm thấy quản trị viên.');
  }

  return c.json({ ok: true, id: targetId });
});

adminRoutes.put('/settings/logo', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const body = await readJson(c);
  const logoUrl = typeof body?.logoUrl === 'string' ? body.logoUrl.trim() : '';
  if (logoUrl.length > 2000) {
    return jsonError(c, 400, 'Đường dẫn logo quá dài.');
  }

  const now = nowIso();
  if (!logoUrl) {
    await c.env.DB.prepare("DELETE FROM site_settings WHERE key = 'logo_url'").run();
    return c.json({ logoUrl: '' });
  }

  await c.env.DB
    .prepare(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ('logo_url', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .bind(logoUrl, now)
    .run();

  return c.json({ logoUrl });
});

export default adminRoutes;
