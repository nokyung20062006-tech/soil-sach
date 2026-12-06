import { Hono } from 'hono';
import { BUYBACK_STATUS, CATEGORIES, CONDITIONS } from '../../shared/constants.js';
import { bumpSyncStmts, nextCounter, nowIso, parseJson } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { requireAuth } from '../lib/session.js';

const VALID_CATEGORIES = new Set(CATEGORIES.map((c) => c.name));
const VALID_CONDITIONS = new Set(CONDITIONS.map((c) => c.name));
const VALID_YELLOWING = new Set(['Không', 'Nhẹ', 'Nhiều']);
const VALID_BINARY = new Set(['Không', 'Có']);
const VALID_DELIVERY = new Set(['ship', 'meetup']);
const DEMO_PHOTO_RE = /^demo:[a-zA-Z0-9_-]{1,60}$/;

const ALLOWED_TRANSITIONS = {
  [BUYBACK_STATUS.NEW]: new Set([BUYBACK_STATUS.REVIEWING, BUYBACK_STATUS.REJECTED, BUYBACK_STATUS.CANCELLED]),
  [BUYBACK_STATUS.REVIEWING]: new Set([BUYBACK_STATUS.QUOTED, BUYBACK_STATUS.REJECTED, BUYBACK_STATUS.CANCELLED]),
  [BUYBACK_STATUS.QUOTED]: new Set([BUYBACK_STATUS.ACCEPTED, BUYBACK_STATUS.REJECTED, BUYBACK_STATUS.CANCELLED]),
  [BUYBACK_STATUS.ACCEPTED]: new Set([BUYBACK_STATUS.RECEIVED, BUYBACK_STATUS.CANCELLED]),
  [BUYBACK_STATUS.RECEIVED]: new Set([BUYBACK_STATUS.DONE, BUYBACK_STATUS.REJECTED, BUYBACK_STATUS.CANCELLED]),
  [BUYBACK_STATUS.REJECTED]: new Set(),
  [BUYBACK_STATUS.DONE]: new Set(),
  [BUYBACK_STATUS.CANCELLED]: new Set(),
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

function addMonthsIso(iso, months) {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString();
}

function isSafeBuybackPhoto(val, userId, allowDemo) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (s.startsWith('demo:')) {
    return allowDemo && DEMO_PHOTO_RE.test(s);
  }
  const prefix = `/api/media/buybacks/${userId}/`;
  if (!s.startsWith(prefix) || s.includes('..') || /[\\?#\s%]/.test(s)) return false;
  const tail = s.slice(prefix.length);
  return Boolean(tail && !tail.includes('/'));
}

export function mapBuybackRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    userId: row.user_id,
    title: row.title,
    author: row.author,
    publisher: row.publisher || '',
    year: row.year || '',
    isbn: row.isbn || '',
    categories: parseJson(row.categories_json, []),
    quantity: Number(row.quantity),
    condition: row.condition,
    yellowing: row.yellowing || 'Không',
    markings: row.markings || 'Không',
    coverTear: row.cover_tear || 'Không',
    missingPages: row.missing_pages || 'Không',
    note: row.note || '',
    photos: parseJson(row.photos_json, []),
    delivery: row.delivery,
    status: row.status,
    offerPoints: row.offer_points ?? null,
    cancelReason: row.cancel_reason || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function transitionBuybackStatus(db, id, nextStatus, opts = {}, now = nowIso()) {
  if (!db) throw httpError(503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const row = await db
    .prepare('SELECT * FROM buyback_requests WHERE id = ? OR code = ? LIMIT 1')
    .bind(id, id)
    .first();
  if (!row) throw httpError(404, 'Không tìm thấy yêu cầu thu mua.');

  const allowed = ALLOWED_TRANSITIONS[row.status];
  if (!allowed || !allowed.has(nextStatus)) {
    if (row.status === BUYBACK_STATUS.DONE && nextStatus === BUYBACK_STATUS.DONE) {
      throw httpError(409, 'Yêu cầu thu mua này đã hoàn tất trước đó.');
    }
    throw httpError(400, `Không thể chuyển trạng thái từ "${row.status}" sang "${nextStatus}".`);
  }

  const syncStmts = bumpSyncStmts(db, ['buybacks'], now);

  if (nextStatus === BUYBACK_STATUS.QUOTED) {
    const pts = Number(opts?.offerPoints);
    if (!Number.isInteger(pts) || pts < 1) {
      throw httpError(400, 'Vui lòng nhập số Điểm Xanh báo giá hợp lệ (>= 1).');
    }
    await db.batch([
      db
        .prepare('UPDATE buyback_requests SET status = ?, offer_points = ?, updated_at = ? WHERE id = ?')
        .bind(nextStatus, pts, now, row.id),
      ...syncStmts,
    ]);
  } else if (nextStatus === BUYBACK_STATUS.DONE) {
    const pts = opts?.offerPoints !== undefined ? Number(opts.offerPoints) : Number(row.offer_points);
    if (!Number.isInteger(pts) || pts < 1) {
      throw httpError(400, 'Yêu cầu thu mua chưa có mức Điểm Xanh hợp lệ để hoàn tất.');
    }
    const expiresAt = addMonthsIso(now, 12);
    const reason = `Thu mua hoàn tất: ${row.title} (${row.code})`;
    try {
      await db.batch([
        db
          .prepare('UPDATE buyback_requests SET status = ?, offer_points = ?, updated_at = ? WHERE id = ?')
          .bind(nextStatus, pts, now, row.id),
        db
          .prepare(
            `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
             VALUES (?, ?, ?, ?, 'buyback', ?, ?, ?)`
          )
          .bind(crypto.randomUUID(), row.user_id, pts, reason, row.id, expiresAt, now),
        db
          .prepare('UPDATE users SET points_balance = points_balance + ?, updated_at = ? WHERE id = ?')
          .bind(pts, now, row.user_id),
        ...syncStmts,
      ]);
    } catch (err) {
      const msg = `${err?.message || ''} ${err?.errstr || ''}`;
      if (/SQLITE_CONSTRAINT|constraint failed/i.test(msg)) {
        throw httpError(409, 'Yêu cầu thu mua này đã được cộng Điểm Xanh trước đó.');
      }
      throw err;
    }
  } else if (nextStatus === BUYBACK_STATUS.CANCELLED) {
    const cancelReason =
      typeof opts?.cancelReason === 'string' && opts.cancelReason.trim()
        ? opts.cancelReason.trim().slice(0, 300)
        : row.cancel_reason || 'Đã hủy yêu cầu.';
    await db.batch([
      db
        .prepare('UPDATE buyback_requests SET status = ?, cancel_reason = ?, updated_at = ? WHERE id = ?')
        .bind(nextStatus, cancelReason, now, row.id),
      ...syncStmts,
    ]);
  } else {
    await db.batch([
      db
        .prepare('UPDATE buyback_requests SET status = ?, updated_at = ? WHERE id = ?')
        .bind(nextStatus, now, row.id),
      ...syncStmts,
    ]);
  }

  const updated = await db.prepare('SELECT * FROM buyback_requests WHERE id = ?').bind(row.id).first();
  return mapBuybackRow(updated);
}

const buybacksRoutes = new Hono();
buybacksRoutes.use('*', requireAuth);

buybacksRoutes.get('/', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const res = await c.env.DB
    .prepare('SELECT * FROM buyback_requests WHERE user_id = ? ORDER BY created_at DESC, rowid DESC')
    .bind(user.id)
    .all();
  return c.json({ requests: (res?.results || []).map(mapBuybackRow) });
});

buybacksRoutes.post('/', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const trimStr = (v) => (typeof v === 'string' ? v.trim() : '');
  const fieldErrors = {};

  const title = trimStr(body.title);
  if (!title) fieldErrors.title = 'Vui lòng nhập tên sách.';
  else if (title.length > 120) fieldErrors.title = 'Tên sách tối đa 120 ký tự.';

  const author = trimStr(body.author);
  if (!author) fieldErrors.author = 'Vui lòng nhập tác giả.';
  else if (author.length > 120) fieldErrors.author = 'Tên tác giả tối đa 120 ký tự.';

  const publisher = trimStr(body.publisher).slice(0, 120);
  const year = trimStr(body.year);
  if (year && !/^\d{4}$/.test(year)) fieldErrors.year = 'Năm xuất bản gồm 4 chữ số.';

  const isbn = trimStr(body.isbn);
  if (isbn && !/^[A-Za-z0-9]{1,20}$/.test(isbn)) fieldErrors.isbn = 'ISBN chỉ nhập chữ và số.';

  const rawCats = Array.isArray(body.categories) ? body.categories : [];
  const categories = [...new Set(rawCats.map(trimStr).filter(Boolean))];
  if (categories.length < 1 || categories.some((cat) => !VALID_CATEGORIES.has(cat))) {
    fieldErrors.categories = 'Vui lòng chọn ít nhất 1 thể loại hợp lệ.';
  }

  const rawQty = body.quantity;
  const isIntInput =
    typeof rawQty === 'number' || (typeof rawQty === 'string' && /^\d+$/.test(rawQty.trim()));
  const quantity = isIntInput ? Number(rawQty) : NaN;
  if (!Number.isInteger(quantity) || quantity < 1) {
    fieldErrors.quantity = 'Vui lòng nhập số lượng từ 1 cuốn.';
  } else if (quantity > 50) {
    fieldErrors.quantity = 'Lô lớn hơn 50 cuốn, vui lòng liên hệ Soil Sách.';
  }

  const condition = trimStr(body.condition);
  if (!VALID_CONDITIONS.has(condition)) {
    fieldErrors.condition = 'Vui lòng chọn mức độ tình trạng hợp lệ.';
  }

  const yellowing = trimStr(body.yellowing);
  if (!VALID_YELLOWING.has(yellowing)) fieldErrors.yellowing = 'Mức độ ố vàng không hợp lệ.';

  const markings = trimStr(body.markings);
  if (!VALID_BINARY.has(markings)) fieldErrors.markings = 'Thông tin ghi chú/gạch chân không hợp lệ.';

  const coverTear = trimStr(body.coverTear);
  if (!VALID_BINARY.has(coverTear)) fieldErrors.coverTear = 'Thông tin rách bìa không hợp lệ.';

  const missingPages = trimStr(body.missingPages);
  if (!VALID_BINARY.has(missingPages)) fieldErrors.missingPages = 'Thông tin mất trang không hợp lệ.';

  const note = trimStr(body.note);
  if (note.length > 300) fieldErrors.note = 'Ghi chú tối đa 300 ký tự.';

  const delivery = trimStr(body.delivery);
  if (!VALID_DELIVERY.has(delivery)) {
    fieldErrors.delivery = 'Vui lòng chọn hình thức giao sách hợp lệ.';
  }

  const allowDemo = c.env?.ALLOW_DEMO_TOOLS === 'true';
  const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
  const photos = rawPhotos.map(trimStr).filter(Boolean);
  if (photos.length < 3 || photos.length > 8) {
    fieldErrors.photos = 'Vui lòng tải lên từ 3 đến 8 ảnh sách.';
  } else if (photos.some((p) => !isSafeBuybackPhoto(p, user.id, allowDemo))) {
    fieldErrors.photos = 'Danh sách ảnh chứa đường dẫn không hợp lệ hoặc không thuộc tài khoản của bạn.';
  }

  if (Object.keys(fieldErrors).length) {
    return jsonError(c, 400, Object.values(fieldErrors)[0], fieldErrors);
  }

  const seq = await nextCounter(c.env.DB, 'buyback');
  const code = `TM-${String(seq).padStart(4, '0')}`;
  const id = crypto.randomUUID();
  const now = nowIso();
  const status = BUYBACK_STATUS.NEW;

  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `INSERT INTO buyback_requests (
           id, code, user_id, title, author, publisher, year, isbn, categories_json,
           quantity, condition, yellowing, markings, cover_tear, missing_pages, note,
           photos_json, delivery, status, offer_points, cancel_reason, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '', ?, ?)`
      )
      .bind(
        id,
        code,
        user.id,
        title,
        author,
        publisher,
        year,
        isbn,
        JSON.stringify(categories),
        quantity,
        condition,
        yellowing,
        markings,
        coverTear,
        missingPages,
        note,
        JSON.stringify(photos),
        delivery,
        status,
        now,
        now
      ),
    ...bumpSyncStmts(c.env.DB, ['buybacks'], now),
  ]);

  const created = await c.env.DB.prepare('SELECT * FROM buyback_requests WHERE id = ?').bind(id).first();
  return c.json({ request: mapBuybackRow(created) }, 201);
});

buybacksRoutes.patch('/:id', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const idOrCode = c.req.param('id').trim();
  const row = await c.env.DB
    .prepare('SELECT * FROM buyback_requests WHERE id = ? OR code = ? LIMIT 1')
    .bind(idOrCode, idOrCode)
    .first();

  if (!row) return jsonError(c, 404, 'Không tìm thấy yêu cầu thu mua.');
  if (row.user_id !== user.id) {
    return jsonError(c, 403, 'Bạn không có quyền thao tác yêu cầu thu mua này.');
  }

  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  let nextStatus;
  let cancelReason;

  if (action === 'accept') {
    if (row.status !== BUYBACK_STATUS.QUOTED) {
      return jsonError(c, 400, 'Chỉ có thể chấp nhận khi yêu cầu đang ở trạng thái Đã báo giá.');
    }
    nextStatus = BUYBACK_STATUS.ACCEPTED;
  } else if (action === 'reject') {
    if (row.status !== BUYBACK_STATUS.QUOTED) {
      return jsonError(c, 400, 'Chỉ có thể từ chối khi yêu cầu đang ở trạng thái Đã báo giá.');
    }
    nextStatus = BUYBACK_STATUS.REJECTED;
  } else if (action === 'cancel') {
    if ([BUYBACK_STATUS.DONE, BUYBACK_STATUS.REJECTED, BUYBACK_STATUS.CANCELLED].includes(row.status)) {
      return jsonError(c, 400, 'Không thể hủy yêu cầu ở trạng thái hiện tại.');
    }
    nextStatus = BUYBACK_STATUS.CANCELLED;
    cancelReason =
      typeof body.cancelReason === 'string' && body.cancelReason.trim()
        ? body.cancelReason.trim().slice(0, 300)
        : 'Người bán hủy yêu cầu.';
  } else {
    return jsonError(c, 400, 'Thao tác không hợp lệ.');
  }

  try {
    const request = await transitionBuybackStatus(c.env.DB, row.id, nextStatus, { cancelReason });
    return c.json({ request });
  } catch (err) {
    if (err.status) return jsonError(c, err.status, err.message);
    throw err;
  }
});

export default buybacksRoutes;
