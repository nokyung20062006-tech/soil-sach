import { Hono } from 'hono';
import { LIMITS, POINT_LIFETIME_MONTHS, POINTS_HELPFUL_VOTE, POST_TYPES } from '../../shared/constants.js';
import { contentRuleError, normalize, parseTags } from '../../shared/rules.js';
import { bumpSyncStmts, nowIso, parseJson } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';
import { requireAuth } from '../lib/session.js';
import { addMonthsIso } from './reviews.js';

const ALL_POST_TYPES = new Set(POST_TYPES.map((t) => t.value));
const DEMO_PHOTO_RE = /^demo:[a-zA-Z0-9_-]{1,60}$/;
const HASHTAG_RE = /^#[^\s#]+$/;

export const POST_SELECT_SQL = `
  SELECT p.*,
         u.display_name AS author_display_name,
         u.username AS author_username,
         u.avatar_url AS author_avatar_url,
         u.is_official AS author_is_official,
         b.slug AS book_slug,
         b.title AS book_title,
         b.author AS book_author
  FROM community_posts p
  JOIN users u ON u.id = p.user_id
  LEFT JOIN books b ON b.sku = p.book_sku AND b.hidden = 0
`;

function isSafeCommunityImage(val, userId, allowDemo) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (s.startsWith('demo:')) {
    return allowDemo && DEMO_PHOTO_RE.test(s);
  }
  const prefix = `/api/media/community/${userId}/`;
  if (!s.startsWith(prefix) || s.includes('..') || /[\\?#\s%]/.test(s)) return false;
  const tail = s.slice(prefix.length);
  return Boolean(tail && !tail.includes('/'));
}

export function mapPostRow(row, likedByMe = false) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    authorId: row.user_id,
    author: {
      id: row.user_id,
      displayName: row.author_display_name,
      username: row.author_username || '',
      avatarUrl: row.author_avatar_url || '',
      isOfficial: Boolean(row.author_is_official),
    },
    type: row.type,
    title: row.title || '',
    body: row.body,
    bookSku: row.book_sku || null,
    book:
      row.book_sku && row.book_title
        ? {
            sku: row.book_sku,
            slug: row.book_slug,
            title: row.book_title,
            author: row.book_author,
          }
        : null,
    images: parseJson(row.images_json, []),
    tags: parseJson(row.tags_json, []),
    status: row.status,
    pinned: Boolean(row.pinned),
    likesCount: Number(row.likes_count ?? 0),
    likedByMe: Boolean(likedByMe),
    commentsCount: Number(row.comments_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at && row.updated_at !== row.created_at ? row.updated_at : null,
  };
}

function mapCommentRow(row, likedByMe = false) {
  return {
    id: row.id,
    postId: row.post_id,
    userId: row.user_id,
    parentId: row.parent_id || null,
    body: row.body,
    likesCount: Number(row.likes_count ?? 0),
    likedByMe: Boolean(likedByMe),
    createdAt: row.created_at,
    author: {
      id: row.user_id,
      displayName: row.author_display_name,
      username: row.author_username || '',
      avatarUrl: row.author_avatar_url || '',
      isOfficial: Boolean(row.author_is_official),
    },
  };
}

function canViewPost(row, user) {
  if (!row) return false;
  if (row.status === 'published') return true;
  return Boolean(user && (user.id === row.user_id || user.role === 'admin'));
}

function interactionGuard(c, row, user, notFoundMsg) {
  if (!canViewPost(row, user)) return jsonError(c, 404, notFoundMsg);
  if (row.status !== 'published') {
    return jsonError(
      c,
      409,
      row.status === 'pending' ? 'Bài đăng đang chờ duyệt, chưa thể tương tác.' : 'Bài đăng đã bị ẩn, không thể tương tác.'
    );
  }
  return null;
}

function validatePostPayload(payload, user, allowDemo, existingImages = []) {
  const type = typeof payload.type === 'string' ? payload.type.trim() : '';
  if ((type === 'thong-bao' || payload.pinned === true) && user.role !== 'admin') {
    return { status: 403, error: 'Chỉ quản trị viên mới có quyền đăng Thông báo hoặc ghim bài.' };
  }

  const fieldErrors = {};
  if (!ALL_POST_TYPES.has(type)) {
    fieldErrors.type = 'Vui lòng chọn loại bài.';
  }

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if ((type === 'hoi-dap' || type === 'thong-bao') && !title) {
    fieldErrors.title = 'Vui lòng nhập tiêu đề bài viết.';
  } else if (title.length > LIMITS.title) {
    fieldErrors.title = `Tiêu đề tối đa ${LIMITS.title} ký tự.`;
  } else if (title && contentRuleError(title)) {
    fieldErrors.title = contentRuleError(title);
  }

  const body = typeof payload.body === 'string' ? payload.body.trim() : '';
  if (body.length < LIMITS.bodyMin) {
    fieldErrors.body = `Nội dung cần ít nhất ${LIMITS.bodyMin} ký tự.`;
  } else if (body.length > LIMITS.bodyMax) {
    fieldErrors.body = `Nội dung tối đa ${LIMITS.bodyMax} ký tự.`;
  } else if (contentRuleError(`${title} ${body}`)) {
    fieldErrors.body = contentRuleError(`${title} ${body}`);
  }

  let tags = [];
  if (payload.tags !== undefined) {
    if (!Array.isArray(payload.tags) && typeof payload.tags !== 'string') {
      fieldErrors.tags = 'Hashtag không hợp lệ.';
    } else {
      const rawStr = Array.isArray(payload.tags)
        ? payload.tags.map((x) => (typeof x === 'string' ? x : '')).join(' ')
        : payload.tags;
      tags = [...new Set(parseTags(rawStr))];
      if (tags.length > LIMITS.tags || tags.some((t) => !HASHTAG_RE.test(t))) {
        fieldErrors.tags = 'Tối đa 3 hashtag, mỗi hashtag bắt đầu bằng # và không có dấu cách.';
      }
    }
  }

  let images = [];
  if (payload.images !== undefined) {
    if (!Array.isArray(payload.images)) {
      fieldErrors.images = 'Danh sách ảnh không hợp lệ.';
    } else {
      const existingSet = new Set(existingImages);
      images = payload.images.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
      if (images.length > LIMITS.images) {
        fieldErrors.images = `Tối đa ${LIMITS.images} ảnh.`;
      } else if (images.some((img) => !existingSet.has(img) && !isSafeCommunityImage(img, user.id, allowDemo))) {
        fieldErrors.images = 'Ảnh bài viết không hợp lệ hoặc không thuộc tài khoản của bạn.';
      }
    }
  }

  const rawSku = payload.bookSku ?? payload.sku;
  let bookSku = null;
  if (rawSku !== undefined && rawSku !== null && rawSku !== '') {
    if (typeof rawSku !== 'string') {
      fieldErrors.bookSku = 'Mã sách gắn kèm không hợp lệ.';
    } else {
      bookSku = rawSku.trim() || null;
    }
  }

  if (Object.keys(fieldErrors).length) {
    return { status: 400, error: Object.values(fieldErrors)[0], fieldErrors };
  }

  return {
    status: 200,
    data: {
      type,
      title,
      body,
      bookSku,
      images,
      tags,
      pinned: user.role === 'admin' && Boolean(payload.pinned) ? 1 : 0,
    },
  };
}

export async function loadMappedPost(db, id, user) {
  const row = await db.prepare(`${POST_SELECT_SQL} WHERE p.id = ? LIMIT 1`).bind(id).first();
  if (!row) return null;
  let liked = false;
  if (user) {
    const likeRow = await db
      .prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ? LIMIT 1')
      .bind(id, user.id)
      .first();
    liked = Boolean(likeRow);
  }
  return mapPostRow(row, liked);
}

function buildSidebar(publishedPosts, memberRows) {
  const tagCounts = new Map();
  const bookCounts = new Map();
  for (const p of publishedPosts) {
    for (const t of p.tags) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
    if (p.book) {
      const cur = bookCounts.get(p.book.sku);
      bookCounts.set(p.book.sku, {
        sku: p.book.sku,
        slug: p.book.slug,
        title: p.book.title,
        count: (cur?.count || 0) + 1,
      });
    }
  }
  const popularTags = [...tagCounts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([tag, count]) => ({ tag, count }));
  const mentionedBooks = [...bookCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const newMembers = (memberRows || []).map((r) => ({
    id: r.id,
    displayName: r.display_name,
    username: r.username,
    avatarUrl: r.avatar_url || '',
    joinedAt: r.joined_at,
  }));
  return { popularTags, mentionedBooks, newMembers };
}

const communityRoutes = new Hono();

// ponytail: tải các bài hợp lệ và lọc/tổng hợp sidebar trong bộ nhớ cho quy mô cộng đồng vừa; thêm phân trang/FTS5 nếu tăng mạnh.
communityRoutes.get('/posts', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');

  const [postsRes, membersRes, likesRes] = await Promise.all([
    c.env.DB
      .prepare(
        `${POST_SELECT_SQL}
         WHERE p.status = 'published'
            OR (? IS NOT NULL AND p.user_id = ?)
         ORDER BY p.pinned DESC, p.created_at DESC`
      )
      .bind(user?.id ?? null, user?.id ?? null)
      .all(),
    c.env.DB
      .prepare(
        `SELECT id, display_name, username, avatar_url, joined_at
         FROM users
         WHERE is_official = 0
         ORDER BY joined_at DESC
         LIMIT 4`
      )
      .all(),
    user
      ? c.env.DB.prepare('SELECT post_id FROM post_likes WHERE user_id = ?').bind(user.id).all()
      : Promise.resolve({ results: [] }),
  ]);

  const likedSet = new Set((likesRes?.results || []).map((r) => r.post_id));
  const allPosts = (postsRes?.results || []).map((r) => mapPostRow(r, likedSet.has(r.id)));
  const sidebar = buildSidebar(
    allPosts.filter((p) => p.status === 'published'),
    membersRes?.results
  );

  const loai = (c.req.query('loai') || '').trim();
  const tag = (c.req.query('tag') || '').trim().toLowerCase();
  const author = (c.req.query('author') || '').trim();
  const q = normalize((c.req.query('q') || '').slice(0, 100));

  const posts = allPosts.filter((p) => {
    if (loai && p.type !== loai) return false;
    if (tag && !p.tags.includes(tag)) return false;
    if (author && p.userId !== author && p.author.username !== author) return false;
    if (!q) return true;
    return [p.title, p.body, p.tags.join(' '), p.book?.title, p.bookSku].some((f) => normalize(f).includes(q));
  });

  return c.json({ posts, ...sidebar });
});

communityRoutes.get('/posts/:id', async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const id = c.req.param('id');

  const postRow = await c.env.DB.prepare(`${POST_SELECT_SQL} WHERE p.id = ? LIMIT 1`).bind(id).first();
  if (!canViewPost(postRow, user)) {
    return jsonError(c, 404, 'Không tìm thấy bài đăng.');
  }

  const [postLikedRow, commentsRes, commentLikesRes] = await Promise.all([
    user
      ? c.env.DB.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ? LIMIT 1').bind(id, user.id).first()
      : Promise.resolve(null),
    c.env.DB
      .prepare(
        `SELECT c.*,
                u.display_name AS author_display_name,
                u.username AS author_username,
                u.avatar_url AS author_avatar_url,
                u.is_official AS author_is_official
         FROM community_comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.post_id = ?
         ORDER BY c.created_at ASC`
      )
      .bind(id)
      .all(),
    user
      ? c.env.DB
          .prepare(
            `SELECT cl.comment_id
             FROM comment_likes cl
             JOIN community_comments cc ON cc.id = cl.comment_id
             WHERE cc.post_id = ? AND cl.user_id = ?`
          )
          .bind(id, user.id)
          .all()
      : Promise.resolve({ results: [] }),
  ]);

  const likedComments = new Set((commentLikesRes?.results || []).map((r) => r.comment_id));
  const post = mapPostRow(postRow, Boolean(postLikedRow));
  const comments = (commentsRes?.results || []).map((r) => mapCommentRow(r, likedComments.has(r.id)));
  return c.json({ post, comments });
});

communityRoutes.post('/posts', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const payload = await readJson(c);
  if (!payload) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const allowDemo = c.env?.ALLOW_DEMO_TOOLS === 'true';
  const check = validatePostPayload(payload, user, allowDemo);
  if (check.status !== 200) {
    return jsonError(c, check.status, check.error, check.fieldErrors);
  }

  const { data } = check;
  if (data.bookSku) {
    const book = await c.env.DB.prepare('SELECT sku FROM books WHERE sku = ? AND hidden = 0 LIMIT 1').bind(data.bookSku).first();
    if (!book) {
      return jsonError(c, 400, 'Sách gắn kèm không tồn tại trong catalogue.', {
        bookSku: 'Sách gắn kèm không tồn tại trong catalogue.',
      });
    }
  }

  const id = crypto.randomUUID();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `INSERT INTO community_posts (
           id, user_id, type, title, body, book_sku, images_json, tags_json,
           status, pinned, likes_count, comments_count, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, 0, 0, ?, ?)`
      )
      .bind(
        id,
        user.id,
        data.type,
        data.title,
        data.body,
        data.bookSku,
        JSON.stringify(data.images),
        JSON.stringify(data.tags),
        now,
        now
      ),
    ...bumpSyncStmts(c.env.DB, ['community'], now),
  ]);

  const post = await loadMappedPost(c.env.DB, id, user);
  return c.json({ post }, 201);
});

communityRoutes.patch('/posts/:id', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const id = c.req.param('id');

  const existing = await c.env.DB.prepare('SELECT * FROM community_posts WHERE id = ? LIMIT 1').bind(id).first();
  if (!existing) return jsonError(c, 404, 'Không tìm thấy bài đăng.');
  if (existing.user_id !== user.id) {
    return jsonError(c, 403, 'Bạn chỉ có thể chỉnh sửa bài viết của chính mình.');
  }

  const payload = await readJson(c);
  if (!payload) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const allowDemo = c.env?.ALLOW_DEMO_TOOLS === 'true';
  const existingImages = parseJson(existing.images_json, []);
  const check = validatePostPayload({ ...payload, pinned: payload.pinned === true }, user, allowDemo, existingImages);
  if (check.status !== 200) {
    return jsonError(c, check.status, check.error, check.fieldErrors);
  }

  const { data } = check;
  if (data.bookSku) {
    const book = await c.env.DB.prepare('SELECT sku FROM books WHERE sku = ? AND hidden = 0 LIMIT 1').bind(data.bookSku).first();
    if (!book) {
      return jsonError(c, 400, 'Sách gắn kèm không tồn tại trong catalogue.', {
        bookSku: 'Sách gắn kèm không tồn tại trong catalogue.',
      });
    }
  }

  const now = nowIso();
  const createdMs = Date.parse(existing.created_at);
  const editAt =
    Number.isFinite(createdMs) && Date.parse(now) <= createdMs ? new Date(createdMs + 1).toISOString() : now;

  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `UPDATE community_posts
         SET type = ?, title = ?, body = ?, book_sku = ?, images_json = ?, tags_json = ?, status = 'pending', pinned = 0, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        data.type,
        data.title,
        data.body,
        data.bookSku,
        JSON.stringify(data.images),
        JSON.stringify(data.tags),
        editAt,
        id
      ),
    ...bumpSyncStmts(c.env.DB, ['community'], now),
  ]);

  const post = await loadMappedPost(c.env.DB, id, user);
  return c.json({ post });
});

communityRoutes.delete('/posts/:id', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const id = c.req.param('id');

  const existing = await c.env.DB.prepare('SELECT id, user_id FROM community_posts WHERE id = ? LIMIT 1').bind(id).first();
  if (!existing) return jsonError(c, 404, 'Không tìm thấy bài đăng.');
  if (existing.user_id !== user.id && user.role !== 'admin') {
    return jsonError(c, 403, 'Bạn không có quyền xóa bài viết này.');
  }

  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM community_posts WHERE id = ?').bind(id),
    ...bumpSyncStmts(c.env.DB, ['community'], now),
  ]);

  return c.json({ ok: true, id });
});

communityRoutes.post('/posts/:id/like', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const id = c.req.param('id');

  const postRow = await c.env.DB
    .prepare('SELECT id, user_id, status FROM community_posts WHERE id = ? LIMIT 1')
    .bind(id)
    .first();
  const guard = interactionGuard(c, postRow, user, 'Không tìm thấy bài đăng.');
  if (guard) return guard;

  if (postRow.user_id === user.id) {
    return jsonError(c, 403, 'Bạn không thể tự đánh dấu hữu ích cho bài viết của chính mình.');
  }

  const now = nowIso();
  try {
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, user.id, now),
      c.env.DB
        .prepare('UPDATE community_posts SET likes_count = (SELECT COUNT(*) FROM post_likes WHERE post_id = ?) WHERE id = ?')
        .bind(id, id),
      c.env.DB
        .prepare(
          "INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at) VALUES (?, ?, ?, 'Bài viết cộng đồng nhận lượt hữu ích', 'post_helpful', ?, ?, ?)"
        )
        .bind(
          crypto.randomUUID(),
          postRow.user_id,
          POINTS_HELPFUL_VOTE,
          `${id}:${user.id}`,
          addMonthsIso(now, POINT_LIFETIME_MONTHS),
          now
        ),
      c.env.DB
        .prepare('UPDATE users SET points_balance = points_balance + ?, updated_at = ? WHERE id = ?')
        .bind(POINTS_HELPFUL_VOTE, now, postRow.user_id),
      ...bumpSyncStmts(c.env.DB, ['community'], now),
    ]);
  } catch (err) {
    const msg = `${err?.message || ''} ${err?.errstr || ''}`;
    if (/SQLITE_CONSTRAINT|constraint failed/i.test(msg)) {
      return jsonError(c, 409, 'Bạn đã đánh dấu bài viết này là hữu ích rồi.');
    }
    throw err;
  }

  const updated = await c.env.DB.prepare('SELECT likes_count FROM community_posts WHERE id = ?').bind(id).first();
  return c.json({ liked: true, helpful: true, likesCount: Number(updated?.likes_count ?? 0) });
});

communityRoutes.post('/posts/:id/comments', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const postId = c.req.param('id');

  const postRow = await c.env.DB
    .prepare('SELECT id, user_id, status FROM community_posts WHERE id = ? LIMIT 1')
    .bind(postId)
    .first();
  const guard = interactionGuard(c, postRow, user, 'Không tìm thấy bài đăng.');
  if (guard) return guard;

  const payload = await readJson(c);
  if (!payload) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const rawBody = payload.body ?? payload.text;
  const body = typeof rawBody === 'string' ? rawBody.trim() : '';
  if (!body) {
    return jsonError(c, 400, 'Vui lòng nhập nội dung bình luận.', { body: 'Vui lòng nhập nội dung bình luận.' });
  }
  if (body.length > LIMITS.comment) {
    const msg = `Bình luận tối đa ${LIMITS.comment} ký tự.`;
    return jsonError(c, 400, msg, { body: msg });
  }
  const ruleErr = contentRuleError(body);
  if (ruleErr) {
    return jsonError(c, 400, ruleErr, { body: ruleErr });
  }

  let effectiveParentId = null;
  if (payload.parentId !== undefined && payload.parentId !== null && payload.parentId !== '') {
    if (typeof payload.parentId !== 'string') {
      return jsonError(c, 400, 'Bình luận cha không hợp lệ.');
    }
    const parentRow = await c.env.DB
      .prepare('SELECT id, post_id, parent_id FROM community_comments WHERE id = ? LIMIT 1')
      .bind(payload.parentId)
      .first();
    if (!parentRow || parentRow.post_id !== postId) {
      return jsonError(c, 400, 'Bình luận cha không thuộc bài viết này.');
    }
    effectiveParentId = parentRow.parent_id || parentRow.id;
  }

  const id = crypto.randomUUID();
  const now = nowIso();
  await c.env.DB.batch([
    c.env.DB
      .prepare(
        `INSERT INTO community_comments (id, post_id, user_id, parent_id, body, likes_count, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`
      )
      .bind(id, postId, user.id, effectiveParentId, body, now),
    c.env.DB
      .prepare(
        'UPDATE community_posts SET comments_count = (SELECT COUNT(*) FROM community_comments WHERE post_id = ?) WHERE id = ?'
      )
      .bind(postId, postId),
    ...bumpSyncStmts(c.env.DB, ['community'], now),
  ]);

  const [commentRow, postCountRow] = await Promise.all([
    c.env.DB
      .prepare(
        `SELECT c.*,
                u.display_name AS author_display_name,
                u.username AS author_username,
                u.avatar_url AS author_avatar_url,
                u.is_official AS author_is_official
         FROM community_comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.id = ?
         LIMIT 1`
      )
      .bind(id)
      .first(),
    c.env.DB.prepare('SELECT comments_count FROM community_posts WHERE id = ?').bind(postId).first(),
  ]);

  return c.json(
    {
      comment: mapCommentRow(commentRow, false),
      commentsCount: Number(postCountRow?.comments_count ?? 0),
    },
    201
  );
});

communityRoutes.post('/comments/:id/like', requireAuth, async (c) => {
  if (!c.env?.DB) return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  const user = c.get('user');
  const commentId = c.req.param('id');

  const row = await c.env.DB
    .prepare(
      `SELECT c.id, p.user_id AS post_user_id, p.status AS post_status
       FROM community_comments c
       JOIN community_posts p ON p.id = c.post_id
       WHERE c.id = ?
       LIMIT 1`
    )
    .bind(commentId)
    .first();
  const guard = interactionGuard(
    c,
    row && { status: row.post_status, user_id: row.post_user_id },
    user,
    'Không tìm thấy bình luận.'
  );
  if (guard) return guard;

  const existing = await c.env.DB
    .prepare('SELECT 1 FROM comment_likes WHERE comment_id = ? AND user_id = ? LIMIT 1')
    .bind(commentId, user.id)
    .first();
  const now = nowIso();
  const liked = !existing;

  await c.env.DB.batch([
    liked
      ? c.env.DB
          .prepare('INSERT OR IGNORE INTO comment_likes (comment_id, user_id, created_at) VALUES (?, ?, ?)')
          .bind(commentId, user.id, now)
      : c.env.DB.prepare('DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?').bind(commentId, user.id),
    c.env.DB
      .prepare(
        'UPDATE community_comments SET likes_count = (SELECT COUNT(*) FROM comment_likes WHERE comment_id = ?) WHERE id = ?'
      )
      .bind(commentId, commentId),
    ...bumpSyncStmts(c.env.DB, ['community'], now),
  ]);

  const updated = await c.env.DB
    .prepare('SELECT likes_count FROM community_comments WHERE id = ?')
    .bind(commentId)
    .first();
  return c.json({ liked, likesCount: Number(updated?.likes_count ?? 0) });
});

export default communityRoutes;
