import { Hono } from 'hono';
import { bumpSyncStmts, nowIso } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { requireAdmin } from '../lib/session.js';
import { transitionBuybackStatus } from './buybacks.js';
import { loadMappedPost } from './community.js';
import { ORDER_STATUS_KEYS, fetchItemsByOrderCodes, mapOrderRow } from './orders.js';
import { moderateReview } from './reviews.js';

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

const adminRoutes = new Hono();
adminRoutes.use('*', requireAdmin);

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
  const stmts = [
    c.env.DB
      .prepare('UPDATE orders SET status = ?, payment_confirmed = ?, cancel_reason = ?, updated_at = ? WHERE code = ?')
      .bind(nextStatus, paymentConfirmed, cancelReason, now, row.code),
  ];

  if (isCancelling) {
    stmts.push(
      c.env.DB
        .prepare(
          'UPDATE books SET available = 1, updated_at = ? WHERE sku IN (SELECT book_sku FROM order_items WHERE order_code = ?)'
        )
        .bind(now, row.code)
    );
    if (pointsToRefund > 0) {
      stmts.push(
        c.env.DB
          .prepare('UPDATE users SET points_balance = points_balance + ?, updated_at = ? WHERE id = ?')
          .bind(pointsToRefund, now, row.user_id),
        c.env.DB
          .prepare(
            `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
             VALUES (?, ?, ?, ?, 'admin', ?, NULL, ?)`
          )
          .bind(crypto.randomUUID(), row.user_id, pointsToRefund, `Hoàn Điểm Xanh do hủy đơn ${row.code}`, row.code, now)
      );
    }
  }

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
  const row = await c.env.DB.prepare('SELECT id, status, pinned FROM community_posts WHERE id = ? LIMIT 1').bind(id).first();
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

  let nextPinned = Number(row.pinned);
  if (body.pinned !== undefined) {
    if (body.pinned === 0 || body.pinned === 1) {
      nextPinned = body.pinned;
    } else if (typeof body.pinned === 'boolean') {
      nextPinned = body.pinned ? 1 : 0;
    } else {
      return jsonError(c, 400, 'Giá trị pinned không hợp lệ.');
    }
  }

  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB
      .prepare('UPDATE community_posts SET status = ?, pinned = ?, updated_at = ? WHERE id = ?')
      .bind(nextStatus, nextPinned, now, id),
    ...bumpSyncStmts(c.env.DB, ['community'], now),
  ]);

  const post = await loadMappedPost(c.env.DB, id, c.get('user'));
  return c.json({ post });
});

adminRoutes.get('/contact', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const statusFilter = (c.req.query('status') || '').trim();
  if (statusFilter && !VALID_CONTACT_STATUS.has(statusFilter)) {
    return jsonError(c, 400, 'Bộ lọc trạng thái liên hệ không hợp lệ.');
  }
  const sql = statusFilter
    ? 'SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC, rowid DESC'
    : 'SELECT * FROM contact_messages ORDER BY created_at DESC, rowid DESC';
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
