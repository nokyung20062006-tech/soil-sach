import { Hono } from 'hono';
import { parseJson } from '../lib/db.js';
import { jsonError } from '../lib/http.js';
import { mapBookRow } from './books.js';
import { POST_SELECT_SQL, mapPostRow } from './community.js';

const usersRoutes = new Hono();

usersRoutes.get('/:username', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }

  const username = c.req.param('username').trim().toLowerCase();
  if (!username) {
    return jsonError(c, 404, 'Không tìm thấy thành viên.');
  }

  const row = await c.env.DB
    .prepare(
      `SELECT id, display_name, username, avatar_url, bio, fav_categories_json,
              is_official, joined_at, public_shelf
       FROM users
       WHERE LOWER(username) = ?
       LIMIT 1`
    )
    .bind(username)
    .first();

  if (!row) {
    return jsonError(c, 404, 'Không tìm thấy thành viên.');
  }

  const viewer = c.get('user');
  const publicShelf = Number(row.public_shelf) === 1;

  const [postsRes, likesRes, reviewsRes, completedOrderRow, boughtCountRow, shelfRes] = await Promise.all([
    c.env.DB
      .prepare(
        `${POST_SELECT_SQL}
         WHERE p.user_id = ? AND p.status = 'published'
         ORDER BY p.created_at DESC`
      )
      .bind(row.id)
      .all(),
    viewer
      ? c.env.DB.prepare('SELECT post_id FROM post_likes WHERE user_id = ?').bind(viewer.id).all()
      : Promise.resolve({ results: [] }),
    c.env.DB
      .prepare(
        `SELECT r.id, r.book_sku, r.rating, r.body, r.images_json,
                r.verified_buyer, r.helpful_count, r.reviewed_at, r.created_at,
                b.slug AS book_slug, b.title AS book_title, b.author AS book_author
         FROM book_reviews r
         JOIN books b ON b.sku = r.book_sku AND b.hidden = 0
         WHERE r.user_id = ? AND r.status = 'approved'
         ORDER BY r.created_at DESC`
      )
      .bind(row.id)
      .all(),
    c.env.DB
      .prepare("SELECT 1 FROM orders WHERE user_id = ? AND status IN ('completed', '4') LIMIT 1")
      .bind(row.id)
      .first(),
    c.env.DB
      .prepare(
        `SELECT COUNT(oi.id) AS count
         FROM order_items oi
         JOIN orders o ON o.code = oi.order_code
         WHERE o.user_id = ? AND o.status IN ('completed', '4')`
      )
      .bind(row.id)
      .first(),
    publicShelf
      ? c.env.DB
          .prepare(
            `SELECT b.rowid AS id, b.*
             FROM user_favorites uf
             JOIN books b ON b.sku = uf.book_sku AND b.hidden = 0
             WHERE uf.user_id = ?
             ORDER BY uf.created_at DESC`
          )
          .bind(row.id)
          .all()
      : Promise.resolve(null),
  ]);

  const likedSet = new Set((likesRes?.results || []).map((r) => r.post_id));
  const posts = (postsRes?.results || []).map((r) => mapPostRow(r, likedSet.has(r.id)));
  const reviews = (reviewsRes?.results || []).map((r) => ({
    id: r.id,
    bookSku: r.book_sku,
    bookSlug: r.book_slug,
    bookTitle: r.book_title,
    bookAuthor: r.book_author,
    rating: Number(r.rating),
    body: r.body || '',
    images: parseJson(r.images_json, []),
    verifiedBuyer: Boolean(r.verified_buyer),
    helpfulCount: Number(r.helpful_count ?? 0),
    reviewedAt: r.reviewed_at || null,
    createdAt: r.created_at,
  }));
  const shelf = publicShelf ? (shelfRes?.results || []).map(mapBookRow) : null;
  const purchasedBooksCount = Number(boughtCountRow?.count ?? 0);

  return c.json({
    user: {
      id: row.id,
      displayName: row.display_name,
      username: row.username,
      avatarUrl: row.avatar_url || '',
      bio: row.bio || '',
      favCategories: parseJson(row.fav_categories_json, []),
      isOfficial: Boolean(row.is_official),
      joinedAt: row.joined_at,
      publicShelf,
      hasCompletedOrder: Boolean(completedOrderRow),
      stats: {
        reviewCount: reviews.length,
        postCount: posts.length,
        purchasedBooksCount,
      },
    },
    posts,
    reviews,
    shelf,
  });
});

export default usersRoutes;
