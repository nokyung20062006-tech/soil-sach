import { Hono } from 'hono';
import seedBooks from '../../data/books.json' with { type: 'json' };
import { BUYBACK_STATUS } from '../../shared/constants.js';
import { bumpSyncStmts, nowIso } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { transitionBuybackStatus } from './buybacks.js';
import { ORDER_STATUS_INDEX, ORDER_STATUS_KEYS, fetchItemsByOrderCodes, mapOrderRow } from './orders.js';
import { moderateReview } from './reviews.js';

const DEMO_USERS = [
  ['soil-sach', null, 'official@demo.soilsach', 'user', 1, 'Soil Sách', 'Soil Sách', 'soilsach', '/logo-mark.png', '', '[]', '', 0, '[]', 0, '2026-03-01T00:00:00.000Z'],
  ['demo-minhanh', null, 'minhanh@demo.soilsach', 'user', 0, 'Nguyễn Minh Anh', 'Minh Anh', 'minhanh', '', '', '[]', '', 0, '[]', 3000, '2026-03-01T00:00:00.000Z'],
  ['demo-ngocdiep', null, 'ngocdiep@demo.soilsach', 'user', 0, 'Hồ Ngọc Diệp', 'Hồ Ngọc Diệp', 'ngocdiep', '', '', '[]', '', 0, '[]', 0, '2026-11-20T00:00:00.000Z'],
  ['demo-baongoc', null, 'baongoc@demo.soilsach', 'user', 0, 'Trần Bảo Ngọc', 'Trần Bảo Ngọc', 'baongoc', '', '', '[]', '', 0, '[]', 0, '2026-12-01T00:00:00.000Z'],
];

const DEMO_POSTS = [
  [
    'p1', 'soil-sach', 'thong-bao', 'Soil Sách lên kệ 15 cuốn đầu tiên',
    'Chào cả nhà! Soil Sách vừa lên kệ 15 cuốn sách cũ đầu tiên, trải đều 6 thể loại: Tình cảm, Văn học kinh điển, Giả tưởng, Văn học Việt Nam, Thiếu nhi và Kỹ năng sống. Mỗi cuốn chỉ có một bản, có ảnh và ghi chú tình trạng riêng.\n\nNếu nhà bạn có sách đã đọc xong, bạn có thể gửi bán lại cho Soil Sách ở mục "Bán lại sách cũ": điền thông tin, chụp ảnh sách, Soil Sách kiểm tra rồi báo giá bằng Điểm Xanh để bạn đổi lấy cuốn tiếp theo.',
    null, '[]', '["#thongbao","#banlaisach"]', 'published', 1, 2, 3, '2026-12-04T02:00:00.000Z',
  ],
  [
    'p2', 'demo-minhanh', 'cam-nhan', '',
    'Cuối tuần rồi mình đọc lại Kiêu hãnh và định kiến sau gần mười năm. Hồi đi học mình chỉ để ý chuyện tình của Elizabeth và Darcy, lần này lại thích cách Elizabeth tự nhận ra mình cũng có định kiến và dám thay đổi suy nghĩ. Darcy cũng vậy, cả hai đều phải bớt tin vào ấn tượng đầu tiên của mình. Đọc lúc lớn hơn thấy truyện hóm hỉnh và tinh tế hơn mình nhớ.\n\nCó ai cũng từng đọc lại một cuốn và thấy khác hẳn lần đầu không?',
    'SOIL-001', '["Ảnh minh họa 1","Ảnh minh họa 2"]', '["#camnhan","#vanhockinhdien","#doclai"]', 'published', 0, 2, 3, '2026-12-05T13:15:00.000Z',
  ],
  [
    'p3', 'demo-baongoc', 'hoi-dap', 'Sách tình trạng Tốt và Khá khác nhau ở đâu?',
    'Mình mới mua sách cũ lần đầu nên hơi phân vân. Trên trang thấy ghi tình trạng Tốt và Khá, hai mức này khác nhau thế nào? Sách Khá thì còn đọc thoải mái không mọi người?',
    null, '[]', '["#hoidap","#tinhtrangsach"]', 'published', 0, 1, 1, '2026-12-05T03:30:00.000Z',
  ],
  [
    'p4', 'demo-ngocdiep', 'ke-sach', '',
    'Góc đọc cuối tuần của mình: một kệ gỗ nhỏ cạnh cửa sổ với 6 cuốn đang đọc dở và chờ đọc. Sáng chủ nhật pha ấm trà, đọc vài chương là thấy cả tuần nhẹ hẳn. Mọi người khoe góc đọc của mình với nhé!',
    null, '["Ảnh kệ sách"]', '["#kesach","#gocdoc"]', 'published', 0, 1, 1, '2026-12-03T09:00:00.000Z',
  ],
  [
    'p5', 'demo-baongoc', 'cam-nhan', '',
    'Mình vừa đọc xong Dám bị ghét. Sách viết dạng đối thoại giữa một triết gia và một chàng trai trẻ nên đọc khá nhanh, nhưng có nhiều ý mình phải dừng lại nghĩ, nhất là chuyện tách bạch việc của mình với việc của người khác. Có chỗ mình chưa đồng ý hẳn nên rất muốn nghe thêm ý kiến.\n\nAi muốn đọc cùng rồi trao đổi trong Cộng đồng thì để lại bình luận nhé!',
    'SOIL-014', '[]', '["#camnhan","#doccung","#kynangsong"]', 'published', 0, 1, 4, '2026-12-05T01:00:00.000Z',
  ],
];

const DEMO_COMMENTS = [
  ['c1', 'p1', 'demo-ngocdiep', null, 'Chúc mừng Soil Sách! Mình đang dọn kệ, chắc sẽ gửi vài cuốn bán lại.', 1, '2026-12-04T03:12:00.000Z'],
  ['c2', 'p1', 'demo-baongoc', null, 'Mong sắp tới có thêm sách thiếu nhi để mình mua cho em.', 0, '2026-12-04T04:40:00.000Z'],
  ['c3', 'p1', 'soil-sach', 'c2', 'Cảm ơn bạn đã ghé! Sách mới lên kệ có nhãn "Mới lên kệ" trong mục Tất cả sách, bạn ghé xem thường xuyên nhé.', 1, '2026-12-04T06:05:00.000Z'],
  ['c4', 'p2', 'demo-ngocdiep', null, 'Mình cũng thích nhất đoạn Elizabeth đọc lại lá thư và nhận ra mình đã hiểu sai. Lần nào đọc lại cũng thấy đoạn đó hay.', 1, '2026-12-05T14:02:00.000Z'],
  ['c5', 'p2', 'demo-minhanh', 'c4', 'Đúng rồi, tới đoạn đó mình đọc chậm hẳn lại!', 0, '2026-12-05T14:20:00.000Z'],
  ['c6', 'p2', 'demo-baongoc', null, 'Đọc bài này xong muốn đọc lại ngay.', 0, '2026-12-05T15:45:00.000Z'],
  ['c7', 'p3', 'soil-sach', null, 'Chào bạn! Soil Sách chấm tình trạng theo 4 mức: Như mới ●●●● (gần như không có lỗi đáng kể), Tốt ●●●○ (dấu hiệu sử dụng nhẹ, hơi ố hoặc xước nhẹ), Khá ●●○○ (lỗi nhìn rõ: ố vàng, gạch chân, trầy bìa), Cũ ●○○○ (nhiều dấu hiệu sử dụng nhưng vẫn đọc được). Mỗi cuốn còn có bảng kiểm và ghi chú lỗi riêng ở trang chi tiết sách, bạn xem kỹ trước khi đặt nhé.', 1, '2026-12-05T04:15:00.000Z'],
  ['c8', 'p4', 'demo-baongoc', null, 'Kệ đẹp quá!', 0, '2026-12-03T11:30:00.000Z'],
  ['c9', 'p5', 'demo-minhanh', null, 'Mình tham gia! Mình đọc nửa cuốn rồi bỏ dở, đây là dịp để đọc tiếp.', 0, '2026-12-05T01:40:00.000Z'],
  ['c10', 'p5', 'demo-baongoc', 'c9', 'Tuyệt quá, mỗi tuần mình đọc một phần rồi lên đây chia sẻ nhé.', 1, '2026-12-05T02:05:00.000Z'],
  ['c11', 'p5', 'demo-ngocdiep', null, 'Mình cũng thấy ý "việc của ai người nấy lo" nghe đơn giản mà làm khó ghê.', 0, '2026-12-05T02:30:00.000Z'],
  ['c12', 'p5', 'soil-sach', null, 'Cảm ơn bạn đã chia sẻ! Đọc xong bạn có thể viết đánh giá ở trang chi tiết sách để người đọc sau tham khảo.', 0, '2026-12-05T03:00:00.000Z'],
];

const DEMO_POST_LIKES = [
  ['p1', 'demo-ngocdiep', '2026-12-04T02:30:00.000Z'],
  ['p1', 'demo-baongoc', '2026-12-04T04:35:00.000Z'],
  ['p2', 'demo-ngocdiep', '2026-12-05T14:00:00.000Z'],
  ['p2', 'demo-baongoc', '2026-12-05T15:40:00.000Z'],
  ['p3', 'demo-ngocdiep', '2026-12-05T04:00:00.000Z'],
  ['p4', 'demo-baongoc', '2026-12-03T11:25:00.000Z'],
  ['p5', 'demo-ngocdiep', '2026-12-05T02:25:00.000Z'],
];

const DEMO_COMMENT_LIKES = [
  ['c1', 'soil-sach', '2026-12-04T03:20:00.000Z'],
  ['c3', 'demo-baongoc', '2026-12-04T06:10:00.000Z'],
  ['c4', 'demo-baongoc', '2026-12-05T15:42:00.000Z'],
  ['c7', 'demo-baongoc', '2026-12-05T04:20:00.000Z'],
  ['c10', 'demo-ngocdiep', '2026-12-05T02:28:00.000Z'],
];

const BUYBACK_NEXT = {
  [BUYBACK_STATUS.NEW]: BUYBACK_STATUS.REVIEWING,
  [BUYBACK_STATUS.REVIEWING]: BUYBACK_STATUS.QUOTED,
  [BUYBACK_STATUS.ACCEPTED]: BUYBACK_STATUS.RECEIVED,
  [BUYBACK_STATUS.RECEIVED]: BUYBACK_STATUS.DONE,
};

const demoRoutes = new Hono();

demoRoutes.use('*', async (c, next) => {
  if (c.env?.ALLOW_DEMO_TOOLS !== 'true') {
    return jsonError(c, 403, 'Chức năng demo đã tắt.');
  }
  return next();
});

demoRoutes.post('/orders/:code/advance', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const code = c.req.param('code').trim().toUpperCase();
  const row = await c.env.DB.prepare('SELECT * FROM orders WHERE UPPER(code) = ? LIMIT 1').bind(code).first();
  if (!row) return jsonError(c, 404, 'Không tìm thấy đơn hàng.');
  if (row.status === 'cancelled' || row.status === 'returned') {
    return jsonError(c, 400, 'Không thể chuyển tiếp đơn hàng đã hủy hoặc hoàn trả.');
  }

  let nextStatus = row.status;
  let paymentConfirmed = Number(row.payment_confirmed);

  if (!paymentConfirmed) {
    paymentConfirmed = 1;
  } else {
    const idx = ORDER_STATUS_INDEX[row.status] ?? 0;
    if (idx >= 4) {
      return jsonError(c, 409, 'Đơn hàng đã ở bước hoàn tất.');
    }
    nextStatus = ORDER_STATUS_KEYS[idx + 1];
  }

  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB
      .prepare('UPDATE orders SET status = ?, payment_confirmed = ?, updated_at = ? WHERE code = ?')
      .bind(nextStatus, paymentConfirmed, now, row.code),
    ...bumpSyncStmts(c.env.DB, ['orders'], now),
  ]);

  const updated = await c.env.DB.prepare('SELECT * FROM orders WHERE code = ?').bind(row.code).first();
  const itemsByCode = await fetchItemsByOrderCodes(c.env.DB, [row.code]);
  return c.json({ order: mapOrderRow(updated, itemsByCode.get(row.code) || [], false) });
});

demoRoutes.post('/buybacks/:id/advance', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const idOrCode = c.req.param('id').trim();
  const row = await c.env.DB
    .prepare('SELECT * FROM buyback_requests WHERE id = ? OR code = ? LIMIT 1')
    .bind(idOrCode, idOrCode)
    .first();
  if (!row) return jsonError(c, 404, 'Không tìm thấy yêu cầu thu mua.');

  const nextStatus = BUYBACK_NEXT[row.status];
  if (!nextStatus) {
    return jsonError(c, 400, `Không thể chuyển tiếp từ trạng thái "${row.status}".`);
  }

  const body = await readJson(c);
  const opts = {};
  if (nextStatus === BUYBACK_STATUS.QUOTED) {
    opts.offerPoints = body?.offerPoints !== undefined ? body.offerPoints : 2000;
  }

  try {
    const request = await transitionBuybackStatus(c.env.DB, row.id, nextStatus, opts);
    return c.json({ request });
  } catch (err) {
    if (err.status) return jsonError(c, err.status, err.message);
    throw err;
  }
});

demoRoutes.post('/reviews/:id/approve', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  try {
    const review = await moderateReview(c.env.DB, c.req.param('id').trim(), 'approved');
    return c.json({ review });
  } catch (err) {
    if (err.status) return jsonError(c, err.status, err.message);
    throw err;
  }
});

demoRoutes.post('/reset', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const db = c.env.DB;
  const now = nowIso();
  const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();

  const stmts = [
    db.prepare('DELETE FROM comment_likes'),
    db.prepare('DELETE FROM post_likes'),
    db.prepare('DELETE FROM community_comments WHERE parent_id IS NOT NULL'),
    db.prepare('DELETE FROM community_comments'),
    db.prepare('DELETE FROM community_posts'),
    db.prepare('DELETE FROM review_helpful'),
    db.prepare('DELETE FROM book_reviews'),
    db.prepare('DELETE FROM order_items'),
    db.prepare('DELETE FROM orders'),
    db.prepare('DELETE FROM buyback_requests'),
    db.prepare('DELETE FROM point_transactions'),
    db.prepare('DELETE FROM user_favorites'),
    db.prepare('DELETE FROM contact_messages'),
    db.prepare('DELETE FROM books'),
    db.prepare('DELETE FROM users'),
    db.prepare('DELETE FROM counters'),
    ...seedBooks.map((b) =>
      db
        .prepare(
          `INSERT INTO books (
             sku, slug, title, author, categories_json, condition,
             cover_price, price, available,
             original_title, author_country, language, translator,
             publisher, year, pages, size, binding,
             isbn, flaw, checklist_json,
             seller_note, price_reason, listed_at, cover_url, photos_json
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          b.sku,
          b.slug,
          b.title,
          b.author,
          JSON.stringify(b.categories || []),
          b.condition,
          b.coverPrice ?? null,
          b.price,
          b.available ? 1 : 0,
          b.originalTitle ?? null,
          b.authorCountry || '',
          b.language || '',
          b.translator ?? null,
          b.publisher || '',
          b.year || '',
          b.pages || '',
          b.size || '',
          b.binding || '',
          b.isbn ?? null,
          b.flaw || '',
          JSON.stringify(b.checklist ?? null),
          b.sellerNote || '',
          b.priceReason || '',
          b.listedAt || '',
          b.cover || '',
          JSON.stringify(b.photos || [])
        )
    ),
    ...DEMO_USERS.map((u) =>
      db
        .prepare(
          `INSERT INTO users (
             id, google_sub, email, role, is_official,
             name, display_name, username, avatar_url, bio,
             fav_categories_json, phone, public_shelf, addresses_json,
             points_balance, joined_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(...u, u[15])
    ),
    db
      .prepare(
        `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at)
         VALUES ('pt-demo-minhanh-init', 'demo-minhanh', 3000, 'Điểm demo ban đầu', 'system', 'demo-init', ?, ?)`
      )
      .bind(expiresAt, now),
    ...DEMO_POSTS.map((p) =>
      db
        .prepare(
          `INSERT INTO community_posts (
             id, user_id, type, title, body, book_sku, images_json, tags_json,
             status, pinned, likes_count, comments_count, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(...p, p[12])
    ),
    ...DEMO_COMMENTS.map((cm) =>
      db
        .prepare(
          `INSERT INTO community_comments (id, post_id, user_id, parent_id, body, likes_count, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(...cm)
    ),
    ...DEMO_POST_LIKES.map((pl) =>
      db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').bind(...pl)
    ),
    ...DEMO_COMMENT_LIKES.map((cl) =>
      db.prepare('INSERT INTO comment_likes (comment_id, user_id, created_at) VALUES (?, ?, ?)').bind(...cl)
    ),
    db.prepare("INSERT INTO counters (name, seq) VALUES ('order', 0), ('buyback', 0), ('contact', 0)"),
    db.prepare("INSERT INTO counters (name, seq) VALUES ('book', ?)").bind(seedBooks.length),
    ...bumpSyncStmts(db, ['books', 'orders', 'buybacks', 'community', 'reviews'], now),
  ];

  await db.batch(stmts);
  return c.json({ ok: true, message: 'Đã đặt lại dữ liệu demo.' });
});

export default demoRoutes;
