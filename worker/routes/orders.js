import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { POINT_VALUE, POINTS_MAX_RATIO, SHIPPING_FEE } from '../../shared/constants.js';
import { isValidPhone, normalizePhone } from '../../shared/rules.js';
import { signToken, verifyToken } from '../lib/crypto.js';
import { bumpSyncStmts, nextCounter, nowIso } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { SESSION_TTL_SEC, getSecret, requireAuth, setAuthCookie } from '../lib/session.js';

export const RECEIPT_COOKIE = 'soil_order_receipt';
const VALID_PAYMENTS = new Set(['cod', 'vietqr', 'momo']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ORDER_STATUS_KEYS = [
  'pending',
  'confirmed',
  'preparing',
  'shipping',
  'completed',
  'cancelled',
  'returned',
];

export const ORDER_STATUS_INDEX = Object.fromEntries(ORDER_STATUS_KEYS.map((k, i) => [k, i]));

function vnDateKey(date = new Date()) {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function mapItemRow(row) {
  return {
    sku: row.sku,
    slug: row.slug || row.sku,
    title: row.title,
    author: row.author || '',
    condition: row.condition || '',
    price: Number(row.price),
    coverPrice: row.coverPrice ?? row.cover_price ?? null,
    cover: row.cover || row.cover_url || '',
  };
}

export function mapOrderRow(row, items, maskSensitive = false) {
  const maskedAddress = ['***', row.recipient_ward, row.recipient_district, row.recipient_province]
    .filter(Boolean)
    .join(', ');

  return {
    code: row.code,
    userId: maskSensitive ? null : (row.user_id || null),
    status: ORDER_STATUS_INDEX[row.status] ?? 0,
    statusKey: row.status,
    payment: row.payment_method,
    paymentConfirmed: Boolean(row.payment_confirmed),
    subtotal: Number(row.subtotal),
    shippingFee: Number(row.shipping_fee),
    pointsUsed: Number(row.points_used ?? 0),
    pointsDiscount: Number(row.points_discount ?? 0),
    total: Number(row.total),
    cancelReason: row.cancel_reason || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(maskSensitive ? { maskedAddress } : {}),
    recipient: maskSensitive
      ? {
          name: row.customer_name,
          province: row.recipient_province,
          district: row.recipient_district,
          ward: row.recipient_ward,
          maskedAddress,
        }
      : {
          name: row.customer_name,
          phone: row.customer_phone,
          email: row.customer_email || '',
          province: row.recipient_province,
          district: row.recipient_district,
          ward: row.recipient_ward,
          address: row.recipient_address,
          note: row.recipient_note || '',
        },
    items,
  };
}

export async function fetchItemsByOrderCodes(db, codes) {
  if (!codes.length) return new Map();
  const map = new Map();
  // D1 giới hạn 100 bind params/query -> chia chunk tối đa 80 mã đơn mỗi lượt.
  for (let i = 0; i < codes.length; i += 80) {
    const chunk = codes.slice(i, i + 80);
    const placeholders = chunk.map(() => '?').join(', ');
    const res = await db
      .prepare(
        `SELECT oi.order_code, oi.book_sku AS sku, oi.title, oi.price,
                b.slug, b.author, b.condition, b.cover_url AS cover, b.cover_price AS coverPrice
         FROM order_items oi
         LEFT JOIN books b ON b.sku = oi.book_sku
         WHERE oi.order_code IN (${placeholders})
         ORDER BY oi.rowid ASC`
      )
      .bind(...chunk)
      .all();

    for (const row of res?.results || []) {
      const list = map.get(row.order_code) || [];
      list.push(mapItemRow(row));
      map.set(row.order_code, list);
    }
  }
  return map;
}

async function readReceiptCodes(c, secret = null) {
  const token = getCookie(c, RECEIPT_COOKIE);
  if (!token) return [];
  try {
    const payload = await verifyToken(token, secret || getSecret(c.env));
    return Array.isArray(payload?.codes)
      ? payload.codes.filter((x) => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

async function issueReceiptCookie(c, code, secret = getSecret(c.env)) {
  const existing = await readReceiptCodes(c, secret);
  const codes = [code, ...existing.filter((x) => x !== code)].slice(0, 10);
  const token = await signToken({ codes }, secret, SESSION_TTL_SEC);
  setAuthCookie(c, RECEIPT_COOKIE, token, SESSION_TTL_SEC);
}

const soldOutMessage = (books) =>
  `Rất tiếc, ${books.map((b) => `“${b.title}”`).join(', ')} vừa có người nhận mất rồi. Vui lòng xóa khỏi giỏ để tiếp tục.`;

const ordersRoutes = new Hono();

ordersRoutes.post('/', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }
  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const rawSkus = Array.isArray(body.skus) ? body.skus : [];
  const skus = [...new Set(rawSkus.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean))];
  if (!skus.length) {
    return jsonError(c, 400, 'Giỏ hàng đang trống.');
  }

  const fieldErrors = {};
  if (body.agreed !== true) {
    fieldErrors.agree = 'Vui lòng xác nhận đồng ý với Điều khoản và Điều kiện trước khi đặt hàng.';
  }

  const rec = body.recipient && typeof body.recipient === 'object' && !Array.isArray(body.recipient)
    ? body.recipient
    : null;
  const trimStr = (v) => (typeof v === 'string' ? v.trim() : '');
  const name = trimStr(rec?.name);
  const rawPhone = trimStr(rec?.phone);
  const email = trimStr(rec?.email);
  const province = trimStr(rec?.province);
  const district = trimStr(rec?.district);
  const ward = trimStr(rec?.ward);
  const address = trimStr(rec?.address);
  const note = trimStr(rec?.note);

  if (!name) fieldErrors.name = 'Vui lòng nhập họ và tên.';
  if (!isValidPhone(rawPhone)) fieldErrors.phone = 'Số điện thoại chưa đúng định dạng.';
  if (email && !EMAIL_RE.test(email)) fieldErrors.email = 'Email chưa đúng định dạng.';
  if (!province || !address) {
    fieldErrors.address = 'Vui lòng chọn tỉnh/thành phố và nhập địa chỉ cụ thể.';
  }

  const payment = trimStr(body.payment);
  if (!VALID_PAYMENTS.has(payment)) {
    fieldErrors.payment = 'Phương thức thanh toán không hợp lệ.';
  }

  const rawPoints = body.pointsUsed ?? 0;
  if (typeof rawPoints !== 'number' || !Number.isInteger(rawPoints) || rawPoints < 0) {
    fieldErrors.pointsUsed = 'Số Điểm Xanh sử dụng không hợp lệ.';
  }

  if (Object.keys(fieldErrors).length) {
    return jsonError(c, 400, Object.values(fieldErrors)[0], fieldErrors);
  }

  const user = c.get('user');
  const pointsUsed = rawPoints;
  if (pointsUsed > 0 && !user) {
    return jsonError(c, 400, 'Vui lòng đăng nhập để sử dụng Điểm Xanh.');
  }

  const placeholders = skus.map(() => '?').join(', ');
  const bookRes = await c.env.DB
    .prepare(
      `SELECT sku, slug, title, author, condition, price, cover_price, cover_url, available, hidden
       FROM books
       WHERE sku IN (${placeholders})`
    )
    .bind(...skus)
    .all();

  const bookMap = new Map((bookRes?.results || []).map((b) => [b.sku, b]));
  const missing = skus.filter((s) => !bookMap.has(s));
  if (missing.length) {
    return jsonError(c, 404, `Không tìm thấy sách (${missing.join(', ')}).`);
  }

  const books = skus.map((s) => bookMap.get(s));
  const sold = books.filter((b) => Number(b.available) !== 1 || b.hidden);
  if (sold.length) {
    return jsonError(c, 409, soldOutMessage(sold));
  }

  const subtotal = books.reduce((sum, b) => sum + Number(b.price), 0);
  const shippingFee = SHIPPING_FEE;
  const maxPoints = Math.floor((subtotal * POINTS_MAX_RATIO) / POINT_VALUE);

  if (pointsUsed > maxPoints) {
    return jsonError(c, 400, `Chỉ được dùng tối đa ${maxPoints} Điểm Xanh cho đơn hàng này.`);
  }

  if (pointsUsed > 0) {
    const userRow = await c.env.DB
      .prepare('SELECT points_balance FROM users WHERE id = ?')
      .bind(user.id)
      .first();
    const balance = Number(userRow?.points_balance ?? 0);
    if (pointsUsed > balance) {
      return jsonError(c, 400, 'Số Điểm Xanh hiện tại không đủ.');
    }
  }

  const pointsDiscount = pointsUsed * POINT_VALUE;
  const total = Math.max(0, subtotal + shippingFee - pointsDiscount);
  const paymentConfirmed = payment === 'cod' || (c.env?.ALLOW_DEMO_TOOLS === 'true' && Boolean(body.paymentConfirmed));
  const secret = getSecret(c.env);
  const phone = normalizePhone(rawPhone);
  const now = nowIso();
  const day = vnDateKey();
  const seq = await nextCounter(c.env.DB, `order:${day}`);
  const code = `SS-${day}-${String(seq).padStart(3, '0')}`;

  const stmts = [
    c.env.DB
      .prepare(
        `INSERT INTO orders (
           code, user_id, guest_token_hash, customer_name, customer_phone, customer_email,
           recipient_province, recipient_district, recipient_ward, recipient_address, recipient_note,
           payment_method, payment_confirmed, subtotal, shipping_fee, points_used, points_discount,
           total, status, cancel_reason, created_at, updated_at
         ) VALUES (?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)`
      )
      .bind(
        code,
        user?.id ?? null,
        name,
        phone,
        email,
        province,
        district,
        ward,
        address,
        note,
        payment,
        paymentConfirmed ? 1 : 0,
        subtotal,
        shippingFee,
        pointsUsed,
        pointsDiscount,
        total,
        now,
        now
      ),
    ...books.map((b) =>
      c.env.DB
        .prepare('INSERT INTO order_items (id, order_code, book_sku, title, price) VALUES (?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), code, b.sku, b.title, Number(b.price))
    ),
    ...books.map((b) =>
      c.env.DB
        .prepare('UPDATE books SET available = CASE WHEN hidden = 0 THEN available - 1 ELSE -1 END, updated_at = ? WHERE sku = ?')
        .bind(now, b.sku)
    ),
  ];

  if (pointsUsed > 0) {
    stmts.push(
      c.env.DB
        .prepare('UPDATE users SET points_balance = points_balance - ?, updated_at = ? WHERE id = ?')
        .bind(pointsUsed, now, user.id),
      c.env.DB
        .prepare(
          `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
           VALUES (?, ?, ?, ?, 'order', ?, NULL, ?)`
        )
        .bind(crypto.randomUUID(), user.id, -pointsUsed, `Dùng khi thanh toán đơn ${code}`, code, now)
    );
  }

  stmts.push(...bumpSyncStmts(c.env.DB, ['books', 'orders'], now));

  try {
    await c.env.DB.batch(stmts);
  } catch (err) {
    const errText = `${err?.message || ''} ${err?.errstr || ''}`;
    if (!/SQLITE_CONSTRAINT|constraint failed/i.test(errText)) {
      throw err;
    }

    const recheck = await c.env.DB
      .prepare(`SELECT sku, title, available, hidden FROM books WHERE sku IN (${placeholders})`)
      .bind(...skus)
      .all();
    const soldNow = (recheck?.results || []).filter((b) => Number(b.available) !== 1 || b.hidden);
    if (soldNow.length) {
      return jsonError(c, 409, soldOutMessage(soldNow));
    }

    if (user && pointsUsed > 0) {
      const userNow = await c.env.DB
        .prepare('SELECT points_balance FROM users WHERE id = ?')
        .bind(user.id)
        .first();
      if (Number(userNow?.points_balance ?? 0) < pointsUsed || errText.includes('points_balance')) {
        return jsonError(c, 400, 'Số Điểm Xanh hiện tại không đủ để hoàn tất đơn hàng.');
      }
    }

    return jsonError(c, 400, 'Không thể tạo đơn hàng do dữ liệu không hợp lệ.');
  }

  await issueReceiptCookie(c, code, secret);

  const items = books.map((b) => mapItemRow(b));
  const order = mapOrderRow(
    {
      code,
      user_id: user?.id ?? null,
      customer_name: name,
      customer_phone: phone,
      customer_email: email,
      recipient_province: province,
      recipient_district: district,
      recipient_ward: ward,
      recipient_address: address,
      recipient_note: note,
      payment_method: payment,
      payment_confirmed: paymentConfirmed ? 1 : 0,
      subtotal,
      shipping_fee: shippingFee,
      points_used: pointsUsed,
      points_discount: pointsDiscount,
      total,
      status: 'pending',
      cancel_reason: '',
      created_at: now,
      updated_at: now,
    },
    items,
    false
  );

  return c.json({ order }, 201);
});

ordersRoutes.get('/', requireAuth, async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }
  const user = c.get('user');
  const res = await c.env.DB
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .bind(user.id)
    .all();

  const rows = res?.results || [];
  const itemsByCode = await fetchItemsByOrderCodes(
    c.env.DB,
    rows.map((r) => r.code)
  );
  const orders = rows.map((row) => mapOrderRow(row, itemsByCode.get(row.code) || [], false));
  return c.json({ orders });
});

ordersRoutes.get('/track', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }
  const code = (c.req.query('code') || '').trim().toUpperCase();
  const phone = normalizePhone(c.req.query('phone') || '');
  if (!code || !phone) {
    return jsonError(c, 400, 'Vui lòng nhập mã đơn hàng và số điện thoại.');
  }

  const row = await c.env.DB
    .prepare('SELECT * FROM orders WHERE UPPER(code) = ? LIMIT 1')
    .bind(code)
    .first();

  if (!row || normalizePhone(row.customer_phone) !== phone) {
    return jsonError(c, 404, 'Không tìm thấy đơn hàng hoặc số điện thoại chưa khớp.');
  }

  const itemsByCode = await fetchItemsByOrderCodes(c.env.DB, [row.code]);
  return c.json({ order: mapOrderRow(row, itemsByCode.get(row.code) || [], true) });
});

ordersRoutes.get('/:code', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }
  const code = c.req.param('code').trim().toUpperCase();
  const row = await c.env.DB
    .prepare('SELECT * FROM orders WHERE UPPER(code) = ? LIMIT 1')
    .bind(code)
    .first();

  if (!row) {
    return jsonError(c, 404, 'Không tìm thấy đơn hàng.');
  }

  const user = c.get('user');
  const receiptCodes = await readReceiptCodes(c);
  const allowed =
    user?.role === 'admin' ||
    (user && row.user_id && row.user_id === user.id) ||
    receiptCodes.includes(row.code);

  if (!allowed) {
    return jsonError(
      c,
      user ? 403 : 401,
      user ? 'Bạn không có quyền xem đơn hàng này.' : 'Vui lòng đăng nhập để xem chi tiết đơn hàng.'
    );
  }

  const itemsByCode = await fetchItemsByOrderCodes(c.env.DB, [row.code]);
  return c.json({ order: mapOrderRow(row, itemsByCode.get(row.code) || [], false) });
});

export default ordersRoutes;
