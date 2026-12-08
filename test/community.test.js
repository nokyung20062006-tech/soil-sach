import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import app from '../worker/index.js';
import { signToken } from '../worker/lib/crypto.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');
const contactStatusSql = fs.readFileSync(new URL('../migrations/0003_contact_status.sql', import.meta.url), 'utf8');
const booksRealSql = fs.readFileSync(new URL('../migrations/0004_books_real_data.sql', import.meta.url), 'utf8');
const diemXanhV2Sql = fs.readFileSync(new URL('../migrations/0005_diem_xanh_v2.sql', import.meta.url), 'utf8');
const postHelpfulSql = fs.readFileSync(new URL('../migrations/0006_post_helpful_points.sql', import.meta.url), 'utf8');
const hiddenSql = fs.readFileSync(new URL('../migrations/0007_admin_books_hidden.sql', import.meta.url), 'utf8');
const SECRET = 'test-secret-community-32-chars-minimum!';

function openTestDb({ onBeforeBatch } = {}) {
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
      if (onBeforeBatch) await onBeforeBatch(db);
      db.exec('BEGIN IMMEDIATE');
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

async function sessionCookieFor(userId) {
  const token = await signToken({ sub: userId }, SECRET, 3600);
  return `soil_session=${token}`;
}

test('GET /api/community/posts & /:id: ghim p1 đầu, lọc q/loai/tag/author, sidebar và ẩn bài hidden với người ngoài', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh');
  const ngocDiepCookie = await sessionCookieFor('demo-ngocdiep');

  // Tạo thêm 1 bài hidden của demo-minhanh với hashtag riêng #bian
  db.raw
    .prepare(
      `INSERT INTO community_posts (id, user_id, type, title, body, tags_json, status, pinned)
       VALUES ('p-hidden', 'demo-minhanh', 'cam-nhan', '', 'Bài viết này đã bị ẩn vì lý do kiểm duyệt nội dung cộng đồng.', '["#bian"]', 'hidden', 0)`
    )
    .run();

  // Khách ẩn danh: p1 ghim đầu, không thấy p-hidden, sidebar không có #bian
  const anonRes = await app.request('/api/community/posts', {}, env);
  assert.equal(anonRes.status, 200);
  const anonData = await anonRes.json();
  assert.equal(anonData.posts[0].id, 'p1');
  assert.equal(anonData.posts[0].pinned, true);
  assert.equal('pointsAwarded' in anonData.posts[0], false);
  assert.equal(anonData.posts.some((p) => p.id === 'p-hidden'), false);
  assert.equal(anonData.popularTags.some((t) => t.tag === '#bian'), false);
  assert.ok(anonData.mentionedBooks.some((b) => b.sku === 'SOIL-001'));
  assert.ok(anonData.newMembers.length >= 3);

  // Người dùng khác cũng không thấy bài hidden
  const otherFeed = await app.request('/api/community/posts', { headers: { Cookie: ngocDiepCookie } }, env);
  assert.equal((await otherFeed.json()).posts.some((p) => p.id === 'p-hidden'), false);
  const otherDetail = await app.request('/api/community/posts/p-hidden', { headers: { Cookie: ngocDiepCookie } }, env);
  assert.equal(otherDetail.status, 404);
  const anonDetail = await app.request('/api/community/posts/p-hidden', {}, env);
  assert.equal(anonDetail.status, 404);

  // Chính tác giả xem được bài hidden ở cả feed và chi tiết, nhưng sidebar chỉ tính từ bài published
  const authorFeed = await app.request('/api/community/posts', { headers: { Cookie: minhAnhCookie } }, env);
  const authorData = await authorFeed.json();
  assert.equal(authorData.posts.some((p) => p.id === 'p-hidden'), true);
  assert.equal(authorData.popularTags.some((t) => t.tag === '#bian'), false);
  const authorDetail = await app.request('/api/community/posts/p-hidden', { headers: { Cookie: minhAnhCookie } }, env);
  assert.equal(authorDetail.status, 200);

  // Lọc q không dấu khớp tên sách gắn kèm ("kieu hanh" -> p2 gắn SOIL-001)
  const qRes = await app.request('/api/community/posts?q=kieu%20hanh', {}, env);
  const qData = await qRes.json();
  assert.deepEqual(qData.posts.map((p) => p.id), ['p2']);

  // Lọc ?loai=hoi-dap -> p3
  const loaiRes = await app.request('/api/community/posts?loai=hoi-dap', {}, env);
  assert.deepEqual((await loaiRes.json()).posts.map((p) => p.id), ['p3']);

  // Lọc ?tag=%23doccung -> p5
  const tagRes = await app.request('/api/community/posts?tag=%23doccung', {}, env);
  assert.deepEqual((await tagRes.json()).posts.map((p) => p.id), ['p5']);

  // Lọc ?author=baongoc -> p3, p5
  const authorFilterRes = await app.request('/api/community/posts?author=baongoc', {}, env);
  const authorPostIds = (await authorFilterRes.json()).posts.map((p) => p.id);
  assert.deepEqual(new Set(authorPostIds), new Set(['p3', 'p5']));
});

test('POST /api/community/posts: chặn 401, chặn SĐT/link 400, chặn user thường đăng thông báo/ghim, chặn ảnh sai owner, tạo 201', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh');

  // 401 chưa đăng nhập
  const unauthRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'cam-nhan',
      body: 'Một cuốn sách rất hay để đọc vào những ngày cuối tuần mưa.',
    }),
  }, env);
  assert.equal(unauthRes.status, 401);

  // Chặn SĐT -> 400
  const phoneRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'cam-nhan',
      body: 'Mình muốn nhượng lại cuốn này, liên hệ 0912345678 giúp mình nhé.',
    }),
  }, env);
  assert.equal(phoneRes.status, 400);

  // Chặn link ngoài -> 400
  const linkRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'hoi-dap',
      title: 'Xem thêm ở https://example.com',
      body: 'Mọi người cho mình hỏi cuốn này bản mới in năm nào vậy ạ?',
    }),
  }, env);
  assert.equal(linkRes.status, 400);

  // User thường đăng thong-bao hoặc pinned -> 403
  const noticeRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'thong-bao',
      title: 'Thông báo giả',
      body: 'Đây là nội dung đủ dài hai mươi ký tự để thử quyền đăng thông báo.',
    }),
  }, env);
  assert.equal(noticeRes.status, 403);

  const pinRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'cam-nhan',
      pinned: true,
      body: 'Đây là nội dung đủ dài hai mươi ký tự để thử quyền ghim bài.',
    }),
  }, env);
  assert.equal(pinRes.status, 403);

  // Ảnh sai owner / traversal / demo khi ALLOW_DEMO_TOOLS=false -> 400
  const badImgRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'ke-sach',
      body: 'Kệ sách mới dọn gọn gàng để đón thêm vài cuốn văn học kinh điển.',
      images: ['/api/media/community/demo-ngocdiep/a.jpg'],
    }),
  }, env);
  assert.equal(badImgRes.status, 400);

  const demoImgBlocked = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'ke-sach',
      body: 'Kệ sách mới dọn gọn gàng để đón thêm vài cuốn văn học kinh điển.',
      images: ['demo:ke-sach'],
    }),
  }, env);
  assert.equal(demoImgBlocked.status, 400);

  // Tạo thành công -> 201 và tăng sync_markers('community')
  const beforeSync = db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'community'").get().version;
  const okRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'cam-nhan',
      body: 'Mình vừa đọc xong Mắt biếc bản bìa cũ, giấy hơi ngả vàng nhưng rất có cảm xúc.',
      bookSku: 'SOIL-009',
      images: ['/api/media/community/demo-minhanh/pic1.webp'],
      tags: ['#camnhan', '#matbiec'],
    }),
  }, env);
  assert.equal(okRes.status, 201);
  const { post } = await okRes.json();
  assert.equal(post.author.id, 'demo-minhanh');
  assert.equal(post.status, 'pending');
  assert.equal(post.pinned, false);
  assert.equal(post.book.sku, 'SOIL-009');
  assert.deepEqual(post.images, ['/api/media/community/demo-minhanh/pic1.webp']);
  assert.deepEqual(post.tags, ['#camnhan', '#matbiec']);
  assert.equal(post.updatedAt, null);

  const afterSync = db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'community'").get().version;
  assert.equal(afterSync, beforeSync + 1);

  // Admin đăng 'thong-bao' + pinned: true -> vẫn vào pending và pinned: false
  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-post', 'adminp@soilsach.vn', 'admin', 'Admin', 'Admin', 'adminp')")
    .run();
  const adminCookie = await sessionCookieFor('admin-post');
  const adminPostRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      type: 'thong-bao',
      title: 'Thông báo lịch kiểm sách cuối tuần',
      pinned: true,
      body: 'Soil Sách tạm nghỉ kiểm kê kho sách vào sáng Chủ nhật tuần này nhé.',
    }),
  }, env);
  assert.equal(adminPostRes.status, 201);
  const adminPost = (await adminPostRes.json()).post;
  assert.equal(adminPost.status, 'pending');
  assert.equal(adminPost.pinned, false);
});

test('PATCH/DELETE phân quyền 403, kiểm duyệt pending/hidden chặn tương tác 409/404, like bài & comment, comments gộp cấp 2', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  db.raw.prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')").run();

  const minhAnhCookie = await sessionCookieFor('demo-minhanh');
  const ngocDiepCookie = await sessionCookieFor('demo-ngocdiep');
  const adminCookie = await sessionCookieFor('admin-1');

  // Minh Anh tạo bài mới -> mặc định status = 'pending', pinned = false
  const createRes = await app.request('/api/community/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'hoi-dap',
      title: 'Tìm sách truyện ngắn cuối tuần',
      body: 'Mọi người gợi ý giúp mình vài tập truyện ngắn nhẹ nhàng dễ đọc cuối tuần nhé.',
      tags: ['#hoidap'],
    }),
  }, env);
  const { post } = await createRes.json();
  assert.equal(post.status, 'pending');
  assert.equal(post.pinned, false);

  // Bài pending: ẩn khỏi GET /posts của người khác & Admin, nhưng tác giả thấy; GET /posts/:id tác giả & Admin xem được, người ngoài -> 404
  assert.equal((await (await app.request('/api/community/posts', { headers: { Cookie: ngocDiepCookie } }, env)).json()).posts.some((p) => p.id === post.id), false);
  assert.equal((await (await app.request('/api/community/posts', { headers: { Cookie: adminCookie } }, env)).json()).posts.some((p) => p.id === post.id), false);
  assert.equal((await (await app.request('/api/community/posts', { headers: { Cookie: minhAnhCookie } }, env)).json()).posts.some((p) => p.id === post.id), true);
  assert.equal((await app.request(`/api/community/posts/${post.id}`, { headers: { Cookie: ngocDiepCookie } }, env)).status, 404);
  assert.equal((await app.request(`/api/community/posts/${post.id}`, { headers: { Cookie: minhAnhCookie } }, env)).status, 200);
  assert.equal((await app.request(`/api/community/posts/${post.id}`, { headers: { Cookie: adminCookie } }, env)).status, 200);

  // Chặn tương tác khi pending: người ngoài -> 404, tác giả & admin -> 409
  assert.equal((await app.request(`/api/community/posts/${post.id}/like`, { method: 'POST', headers: { Cookie: ngocDiepCookie } }, env)).status, 404);
  assert.equal((await app.request(`/api/community/posts/${post.id}/like`, { method: 'POST', headers: { Cookie: minhAnhCookie } }, env)).status, 409);
  assert.equal((await app.request(`/api/community/posts/${post.id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ body: 'Bình luận thử khi đang chờ duyệt.' }),
  }, env)).status, 409);

  // Admin duyệt đăng và ghim bài
  const approveRes = await app.request(`/api/admin/community/posts/${post.id}/moderate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'published', pinned: true }),
  }, env);
  assert.equal(approveRes.status, 200);
  const approved = (await approveRes.json()).post;
  assert.equal(approved.status, 'published');
  assert.equal(approved.pinned, true);
  assert.equal(approved.updatedAt, null);

  // Ngọc Diệp & Admin đều không được PATCH bài của Minh Anh -> 403
  for (const cookie of [ngocDiepCookie, adminCookie]) {
    const patchForbidden = await app.request(`/api/community/posts/${post.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        type: 'hoi-dap',
        title: 'Sửa trái phép',
        body: 'Nội dung sửa trái phép đủ hai mươi ký tự để kiểm tra quyền.',
      }),
    }, env);
    assert.equal(patchForbidden.status, 403);
  }

  // Minh Anh PATCH bài đang pinned: không bị 403, bài chuyển về pending & pinned = false, giữ updatedAt
  const patchOk = await app.request(`/api/community/posts/${post.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      type: 'hoi-dap',
      title: 'Tìm tập truyện ngắn đọc cuối tuần',
      body: 'Mọi người gợi ý giúp mình vài tập truyện ngắn nhẹ nhàng, chữ thoáng dễ đọc nhé.',
      tags: ['#hoidap', '#truyenngan'],
    }),
  }, env);
  assert.equal(patchOk.status, 200);
  const patched = (await patchOk.json()).post;
  assert.equal(patched.title, 'Tìm tập truyện ngắn đọc cuối tuần');
  assert.equal(patched.status, 'pending');
  assert.equal(patched.pinned, false);
  assert.ok(patched.updatedAt);

  // Khi về pending sau sửa: Ngọc Diệp tương tác -> 404, Minh Anh -> 409
  assert.equal((await app.request(`/api/community/posts/${post.id}/like`, { method: 'POST', headers: { Cookie: ngocDiepCookie } }, env)).status, 404);
  assert.equal((await app.request(`/api/community/posts/${post.id}/like`, { method: 'POST', headers: { Cookie: minhAnhCookie } }, env)).status, 409);

  // Admin duyệt lại published -> Ngọc Diệp mới like/comment thành công
  const reapproveRes = await app.request(`/api/admin/community/posts/${post.id}/moderate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'published' }),
  }, env);
  assert.equal(reapproveRes.status, 200);

  // OP (Minh Anh) tự đánh dấu hữu ích bài của mình -> 403
  const selfVote = await app.request(`/api/community/posts/${post.id}/like`, {
    method: 'POST',
    headers: { Cookie: minhAnhCookie },
  }, env);
  assert.equal(selfVote.status, 403);

  // Người khác (Ngọc Diệp) đánh dấu hữu ích -> 200, +5 Điểm Xanh hạn 12 tháng, bump sync_markers('community')
  const balBefore = db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance;
  const syncBefore = db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'community'").get().version;
  const like1 = await app.request(`/api/community/posts/${post.id}/like`, {
    method: 'POST',
    headers: { Cookie: ngocDiepCookie },
  }, env);
  assert.equal(like1.status, 200);
  assert.deepEqual(await like1.json(), { liked: true, helpful: true, likesCount: 1 });
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, balBefore + 5);
  assert.equal(db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'community'").get().version, syncBefore + 1);

  const tx = db.raw
    .prepare("SELECT delta, expires_at, created_at FROM point_transactions WHERE ref_type = 'post_helpful' AND ref_id = ?")
    .get(`${post.id}:demo-ngocdiep`);
  assert.equal(tx.delta, 5);
  const expectedExp = new Date(tx.created_at);
  expectedExp.setUTCMonth(expectedExp.getUTCMonth() + 12);
  assert.equal(tx.expires_at, expectedExp.toISOString());

  // Bấm lần 2 từ cùng user -> 409, không cộng thêm điểm
  const like2 = await app.request(`/api/community/posts/${post.id}/like`, {
    method: 'POST',
    headers: { Cookie: ngocDiepCookie },
  }, env);
  assert.equal(like2.status, 409);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, balBefore + 5);

  // Comment chặn SĐT/link -> 400
  const badComment = await app.request(`/api/community/posts/${post.id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ngocDiepCookie },
    body: JSON.stringify({ body: 'Xem ở soilsach.com hoặc gọi 0912345678' }),
  }, env);
  assert.equal(badComment.status, 400);

  // Comment chặn parentId thuộc bài khác -> 400 ('c1' thuộc 'p1')
  const wrongParent = await app.request(`/api/community/posts/${post.id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ngocDiepCookie },
    body: JSON.stringify({ body: 'Trả lời nhầm bài', parentId: 'c1' }),
  }, env);
  assert.equal(wrongParent.status, 400);

  // Comment gốc -> reply cấp 2 -> reply vào reply được gộp về gốc (cấp 2)
  const rootRes = await app.request(`/api/community/posts/${post.id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ngocDiepCookie },
    body: JSON.stringify({ body: 'Bạn thử đọc tập truyện ngắn của Thạch Lam xem sao.' }),
  }, env);
  assert.equal(rootRes.status, 201);
  const rootComment = (await rootRes.json()).comment;
  assert.equal(rootComment.parentId, null);

  const reply1Res = await app.request(`/api/community/posts/${post.id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ body: 'Cảm ơn bạn, mình sẽ tìm đọc!', parentId: rootComment.id }),
  }, env);
  const reply1 = (await reply1Res.json()).comment;
  assert.equal(reply1.parentId, rootComment.id);

  const reply2Res = await app.request(`/api/community/posts/${post.id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ngocDiepCookie },
    body: JSON.stringify({ body: 'Chúc bạn đọc vui cuối tuần nha.', parentId: reply1.id }),
  }, env);
  const reply2 = (await reply2Res.json()).comment;
  assert.equal(reply2.parentId, rootComment.id);

  // Toggle like comment
  const cLike1 = await app.request(`/api/community/comments/${rootComment.id}/like`, {
    method: 'POST',
    headers: { Cookie: minhAnhCookie },
  }, env);
  assert.deepEqual(await cLike1.json(), { liked: true, likesCount: 1 });

  const cLike2 = await app.request(`/api/community/comments/${rootComment.id}/like`, {
    method: 'POST',
    headers: { Cookie: minhAnhCookie },
  }, env);
  assert.deepEqual(await cLike2.json(), { liked: false, likesCount: 0 });

  // Kiểm chi tiết bài: đủ 3 comment và commentsCount = 3
  const detailRes = await app.request(`/api/community/posts/${post.id}`, {}, env);
  const detail = await detailRes.json();
  assert.equal(detail.post.commentsCount, 3);
  assert.equal(detail.comments.length, 3);

  // Admin ẩn bài -> chặn like/comment/like comment (tác giả/admin 409, người ngoài 404)
  const hideRes = await app.request(`/api/admin/community/posts/${post.id}/moderate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'hidden' }),
  }, env);
  assert.equal(hideRes.status, 200);
  assert.equal((await app.request(`/api/community/comments/${rootComment.id}/like`, { method: 'POST', headers: { Cookie: minhAnhCookie } }, env)).status, 409);
  assert.equal((await app.request(`/api/community/comments/${rootComment.id}/like`, { method: 'POST', headers: { Cookie: ngocDiepCookie } }, env)).status, 404);
  assert.equal((await app.request(`/api/community/posts/${post.id}/like`, { method: 'POST', headers: { Cookie: adminCookie } }, env)).status, 409);

  // User khác DELETE -> 403
  const delForbidden = await app.request(`/api/community/posts/${post.id}`, {
    method: 'DELETE',
    headers: { Cookie: ngocDiepCookie },
  }, env);
  assert.equal(delForbidden.status, 403);

  // Admin DELETE -> 200 (và cascade xóa bài)
  const delAdmin = await app.request(`/api/community/posts/${post.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  }, env);
  assert.equal(delAdmin.status, 200);

  const afterDel = await app.request(`/api/community/posts/${post.id}`, {}, env);
  assert.equal(afterDel.status, 404);
});

test('POST /api/community/posts/:id/like chặn double-click race (Promise.all) chỉ cộng +5 Điểm Xanh 1 lần', async () => {
  let arrived = 0;
  let release;
  const bothReady = new Promise((resolve) => {
    release = resolve;
  });

  const db = openTestDb({
    async onBeforeBatch() {
      arrived += 1;
      if (arrived === 2) release();
      await bothReady;
    },
  });
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh');

  // p3 do demo-baongoc đăng (published), demo-minhanh chưa từng bấm
  const balBefore = db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-baongoc'").get().points_balance;
  const [race1, race2] = await Promise.all([
    app.request('/api/community/posts/p3/like', { method: 'POST', headers: { Cookie: minhAnhCookie } }, env),
    app.request('/api/community/posts/p3/like', { method: 'POST', headers: { Cookie: minhAnhCookie } }, env),
  ]);

  assert.deepEqual([race1.status, race2.status].sort((a, b) => a - b), [200, 409]);
  assert.equal(
    db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-baongoc'").get().points_balance,
    balBefore + 5
  );
  assert.equal(db.raw.prepare("SELECT likes_count FROM community_posts WHERE id = 'p3'").get().likes_count, 2);
});
