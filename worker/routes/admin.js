import { Hono } from 'hono';
import { BUYBACK_STATUS, POINT_LIFETIME_MONTHS } from '../../shared/constants.js';
import { calcContentPoints } from '../../shared/rules.js';
import { bumpSyncStmts, nowIso, parseJson } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { requireAdmin } from '../lib/session.js';
import { mapBuybackRow, transitionBuybackStatus } from './buybacks.js';
import { POST_SELECT_SQL, loadMappedPost, mapPostRow } from './community.js';
import { ORDER_STATUS_KEYS, fetchItemsByOrderCodes, mapOrderRow } from './orders.js';
import { addMonthsIso, moderateReview } from './reviews.js';

const VALID_BUYBACK_STATUS = new Set(Object.values(BUYBACK_STATUS));
const VALID_REVIEW_STATUS = new Set(['pending', 'approved', 'rejected']);
const VALID_POST_FILTER = new Set(['published', 'pending', 'hidden']);
const VALID_POST_STATUS = new Set(['published', 'hidden']);
const VALID_CONTACT_STATUS = new Set(['new', 'resolved']);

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

export default adminRoutes;
