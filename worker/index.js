import { Hono } from 'hono';
import { jsonError } from './lib/http.js';
import { attachSession } from './lib/session.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import adminRoutes from './routes/admin.js';
import booksRoutes from './routes/books.js';
import buybacksRoutes from './routes/buybacks.js';
import communityRoutes from './routes/community.js';
import contactRoutes from './routes/contact.js';
import demoRoutes from './routes/demo.js';
import ordersRoutes from './routes/orders.js';
import reviewsRoutes from './routes/reviews.js';
import syncRoutes from './routes/sync.js';
import usersRoutes from './routes/users.js';
import { mediaRoutes, uploadsRoutes } from './routes/media.js';

const app = new Hono();

app.use('/api/*', attachSession);

app.get('/api/health', async (c) => {
  const time = new Date().toISOString();
  if (!c.env?.DB) {
    return c.json({ ok: true, db: 'unconfigured', time });
  }
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first();
    return c.json({ ok: true, db: 'ok', time });
  } catch {
    return c.json({ ok: false, db: 'error', time }, 503);
  }
});

app.route('/api/auth', authRoutes);
app.route('/api/account', accountRoutes);
app.route('/api/uploads', uploadsRoutes);
app.route('/api/media', mediaRoutes);
app.route('/api/books', booksRoutes);
app.route('/api/buybacks', buybacksRoutes);
app.route('/api/community', communityRoutes);
app.route('/api/orders', ordersRoutes);
app.route('/api/reviews', reviewsRoutes);
app.route('/api/users', usersRoutes);
app.route('/api/contact', contactRoutes);
app.route('/api/sync', syncRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/demo', demoRoutes);

app.get('/api/settings/logo', async (c) => {
  if (!c.env?.DB) return c.json({ logoUrl: '' });
  try {
    const row = await c.env.DB
      .prepare("SELECT value FROM site_settings WHERE key = 'logo_url' LIMIT 1")
      .first();
    return c.json({ logoUrl: row?.value || '' });
  } catch {
    return c.json({ logoUrl: '' });
  }
});

app.notFound((c) => jsonError(c, 404, 'Không tìm thấy đường dẫn API.'));

app.onError((err, c) => {
  console.error(err);
  return jsonError(c, 500, 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.');
});

export default app;
