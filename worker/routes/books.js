import { Hono } from 'hono';
import { categoryBySlug } from '../../shared/constants.js';
import { normalize } from '../../shared/rules.js';
import { parseJson } from '../lib/db.js';
import { jsonError } from '../lib/http.js';

export function mapBookRow(row) {
  if (!row) return null;
  const rawChecklist = parseJson(row.checklist_json, null);
  const checklist =
    rawChecklist && typeof rawChecklist === 'object' && !Array.isArray(rawChecklist) && Object.keys(rawChecklist).length
      ? rawChecklist
      : null;

  return {
    id: row.id ?? row.sku,
    sku: row.sku,
    slug: row.slug,
    title: row.title,
    author: row.author,
    categories: parseJson(row.categories_json, []),
    condition: row.condition,
    coverPrice: row.cover_price ?? null,
    price: Number(row.price),
    available: Boolean(row.available),
    originalTitle: row.original_title ?? null,
    authorCountry: row.author_country || '',
    language: row.language || '',
    translator: row.translator ?? null,
    publisher: row.publisher || '',
    year: row.year || '',
    pages: row.pages || '',
    size: row.size || '',
    binding: row.binding || '',
    isbn: row.isbn ?? null,
    flaw: row.flaw || '',
    checklist,
    sellerNote: row.seller_note || '',
    priceReason: row.price_reason || '',
    listedAt: row.listed_at || '',
    cover: row.cover_url || '',
    photos: parseJson(row.photos_json, []),
  };
}

function mapReviewRow(row) {
  return {
    id: row.id,
    bookSku: row.book_sku,
    userId: row.user_id,
    rating: Number(row.rating),
    body: row.body || '',
    images: parseJson(row.images_json, []),
    status: row.status,
    verifiedBuyer: Boolean(row.verified_buyer),
    pointsAwarded: Number(row.points_awarded ?? 0),
    helpfulCount: Number(row.helpful_count ?? 0),
    helpfulByMe: Boolean(row.helpful_by_me),
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    displayName: row.display_name,
    username: row.username,
    avatarUrl: row.avatar_url || '',
  };
}

const booksRoutes = new Hono();

booksRoutes.get('/', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }

  const res = await c.env.DB.prepare('SELECT rowid AS id, * FROM books ORDER BY rowid ASC').all();
  let books = (res?.results || []).map(mapBookRow);

  const catParam = (c.req.query('category') || '').trim();
  if (catParam) {
    const bySlug = categoryBySlug(catParam);
    const target = normalize(bySlug ? bySlug.name : catParam);
    books = books.filter((b) => b.categories.some((cat) => normalize(cat) === target));
  }

  const availParam = (c.req.query('available') || '').trim().toLowerCase();
  if (availParam === 'true' || availParam === '1') {
    books = books.filter((b) => b.available);
  } else if (availParam === 'false' || availParam === '0') {
    books = books.filter((b) => !b.available);
  }

  const q = normalize(c.req.query('q') || '').slice(0, 100);
  if (q) {
    const score = (b) => {
      if (normalize(b.title).includes(q)) return 3;
      if (normalize(b.author).includes(q)) return 2;
      const other = [b.sku, b.translator, b.publisher, ...b.categories].map(normalize);
      return other.some((f) => f.includes(q)) ? 1 : 0;
    };
    books = books
      .map((b) => ({ b, s: score(b) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => y.s - x.s || y.b.listedAt.localeCompare(x.b.listedAt))
      .map((x) => x.b);
  }

  return c.json({ books });
});

booksRoutes.get('/:slug', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }

  const slug = c.req.param('slug');
  const row = await c.env.DB
    .prepare('SELECT rowid AS id, * FROM books WHERE slug = ? OR sku = ? LIMIT 1')
    .bind(slug, slug)
    .first();

  if (!row) {
    return jsonError(c, 404, 'Không tìm thấy sách.');
  }

  const book = mapBookRow(row);
  const user = c.get('user');
  const revRes = await c.env.DB
    .prepare(
      `SELECT r.id, r.book_sku, r.user_id, r.rating, r.body, r.images_json,
              r.status, r.verified_buyer, r.points_awarded, r.helpful_count, r.reviewed_at, r.created_at,
              CASE WHEN rh.user_id IS NOT NULL THEN 1 ELSE 0 END AS helpful_by_me,
              u.display_name, u.username, u.avatar_url
       FROM book_reviews r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN review_helpful rh ON rh.review_id = r.id AND rh.user_id = ?
       WHERE r.book_sku = ?
         AND (r.status = 'approved' OR (? IS NOT NULL AND r.user_id = ? AND r.status = 'pending'))
       ORDER BY r.created_at DESC`
    )
    .bind(user?.id ?? null, book.sku, user?.id ?? null, user?.id ?? null)
    .all();

  const reviews = (revRes?.results || []).map(mapReviewRow);
  const approved = reviews.filter((r) => r.status === 'approved');
  const reviewCount = approved.length;
  const avgRating = reviewCount
    ? Math.round((approved.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
    : 0;

  return c.json({ book, reviews, avgRating, reviewCount });
});

export default booksRoutes;
