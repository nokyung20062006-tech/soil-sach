import { Hono } from 'hono';
import { LIMITS } from '../../shared/constants.js';
import { bumpSyncStmts, nowIso, parseJson } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { requireAuth } from '../lib/session.js';

const httpError = (status, message) => Object.assign(new Error(message), { status });

function addMonthsIso(iso, months) {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString();
}

function isSafeReviewImage(val, userId) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  const prefix = `/api/media/reviews/${userId}/`;
  if (!s.startsWith(prefix) || s.includes('..') || /[\\?#\s%]/.test(s)) return false;
  const tail = s.slice(prefix.length);
  return Boolean(tail && !tail.includes('/'));
}

export async function moderateReview(db, reviewId, decision, now = nowIso()) {
  if (!db) throw httpError(503, 'Cơ sở dữ liệu chưa được cấu hình.');
  if (decision !== 'approved' && decision !== 'rejected') {
    throw httpError(400, 'Quyết định duyệt đánh giá không hợp lệ.');
  }

  const row = await db.prepare('SELECT * FROM book_reviews WHERE id = ? LIMIT 1').bind(reviewId).first();
  if (!row) throw httpError(404, 'Không tìm thấy đánh giá.');
  if (row.status !== 'pending') {
    throw httpError(409, 'Đánh giá này đã được xử lý trước đó.');
  }

  const syncStmts = bumpSyncStmts(db, ['reviews'], now);

  if (decision === 'rejected') {
    await db.batch([
      db
        .prepare("UPDATE book_reviews SET status = 'rejected', points_awarded = 0, reviewed_at = ? WHERE id = ?")
        .bind(now, row.id),
      ...syncStmts,
    ]);
  } else {
    const images = parseJson(row.images_json, []);
    const points = Array.isArray(images) && images.length > 0 ? 3 : 2;
    const expiresAt = addMonthsIso(now, 12);
    const reason = `Đánh giá sách ${row.book_sku}`;

    try {
      await db.batch([
        db
          .prepare("UPDATE book_reviews SET status = 'approved', points_awarded = ?, reviewed_at = ? WHERE id = ?")
          .bind(points, now, row.id),
        db
          .prepare(
            `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
             VALUES (?, ?, ?, ?, 'review', ?, ?, ?)`
          )
          .bind(crypto.randomUUID(), row.user_id, points, reason, row.id, expiresAt, now),
        db
          .prepare('UPDATE users SET points_balance = points_balance + ?, updated_at = ? WHERE id = ?')
          .bind(points, now, row.user_id),
        ...syncStmts,
      ]);
    } catch (err) {
      const msg = `${err?.message || ''} ${err?.errstr || ''}`;
      if (/SQLITE_CONSTRAINT|constraint failed/i.test(msg)) {
        throw httpError(409, 'Đánh giá này đã được cộng Điểm Xanh trước đó.');
      }
      throw err;
    }
  }

  const updated = await db.prepare('SELECT * FROM book_reviews WHERE id = ?').bind(row.id).first();
  return {
    id: updated.id,
    bookSku: updated.book_sku,
    userId: updated.user_id,
    rating: Number(updated.rating),
    body: updated.body || '',
    images: parseJson(updated.images_json, []),
    status: updated.status,
    verifiedBuyer: Boolean(updated.verified_buyer),
    pointsAwarded: Number(updated.points_awarded ?? 0),
    reviewedAt: updated.reviewed_at || null,
    createdAt: updated.created_at,
  };
}

const reviewsRoutes = new Hono();

reviewsRoutes.post('/', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const payload = await readJson(c);
  if (!payload) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const trimStr = (v) => (typeof v === 'string' ? v.trim() : '');
  const fieldErrors = {};

  const bookSku = trimStr(payload.bookSku ?? payload.sku);
  if (!bookSku) fieldErrors.bookSku = 'Thiếu mã sách cần đánh giá.';

  const rawRating = payload.rating ?? payload.stars;
  const rating = typeof rawRating === 'number' ? rawRating : NaN;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    fieldErrors.rating = 'Vui lòng chọn số sao từ 1 đến 5.';
  }

  const rawBody = payload.body ?? payload.text;
  const body = typeof rawBody === 'string' ? rawBody.trim() : '';
  if (body.length < LIMITS.bodyMin) {
    fieldErrors.body = `Nội dung đánh giá cần ít nhất ${LIMITS.bodyMin} ký tự.`;
  } else if (body.length > LIMITS.bodyMax) {
    fieldErrors.body = `Nội dung đánh giá tối đa ${LIMITS.bodyMax} ký tự.`;
  }

  const rawImages = payload.images ?? payload.photos;
  let images = [];
  if (rawImages !== undefined) {
    if (!Array.isArray(rawImages)) {
      fieldErrors.images = 'Danh sách ảnh đánh giá không hợp lệ.';
    } else {
      images = rawImages.map(trimStr).filter(Boolean);
      if (images.length > 3) {
        fieldErrors.images = 'Đánh giá chỉ được đính kèm tối đa 3 ảnh.';
      } else if (images.some((img) => !isSafeReviewImage(img, user.id))) {
        fieldErrors.images = 'Ảnh đánh giá không hợp lệ hoặc không thuộc tài khoản của bạn.';
      }
    }
  }

  if (Object.keys(fieldErrors).length) {
    return jsonError(c, 400, Object.values(fieldErrors)[0], fieldErrors);
  }

  const book = await c.env.DB.prepare('SELECT sku FROM books WHERE sku = ? LIMIT 1').bind(bookSku).first();
  if (!book) {
    return jsonError(c, 404, 'Không tìm thấy sách.');
  }

  const bought = await c.env.DB
    .prepare(
      `SELECT 1
       FROM orders o
       JOIN order_items oi ON oi.order_code = o.code
       WHERE o.user_id = ? AND oi.book_sku = ? AND o.status IN ('completed', '4')
       LIMIT 1`
    )
    .bind(user.id, book.sku)
    .first();
  const verifiedBuyer = bought ? 1 : 0;

  const id = crypto.randomUUID();
  const now = nowIso();

  try {
    await c.env.DB.batch([
      c.env.DB
        .prepare(
          `INSERT INTO book_reviews (
             id, book_sku, user_id, rating, body, images_json, status, verified_buyer, points_awarded, reviewed_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, 0, NULL, ?)`
        )
        .bind(id, book.sku, user.id, rating, body, JSON.stringify(images), verifiedBuyer, now),
      ...bumpSyncStmts(c.env.DB, ['reviews'], now),
    ]);
  } catch (err) {
    const msg = `${err?.message || ''} ${err?.errstr || ''}`;
    if (/SQLITE_CONSTRAINT|constraint failed/i.test(msg)) {
      return jsonError(c, 409, 'Bạn đã đánh giá cuốn sách này rồi.');
    }
    throw err;
  }

  return c.json(
    {
      review: {
        id,
        bookSku: book.sku,
        userId: user.id,
        rating,
        body,
        images,
        status: 'pending',
        verifiedBuyer: Boolean(verifiedBuyer),
        pointsAwarded: 0,
        reviewedAt: null,
        createdAt: now,
        displayName: user.displayName,
        username: user.username,
        avatarUrl: user.avatar || '',
      },
    },
    201
  );
});

export default reviewsRoutes;
