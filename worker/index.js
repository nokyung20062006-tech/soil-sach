import { Hono } from 'hono';
import { jsonError } from './lib/http.js';

const app = new Hono();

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

app.notFound((c) => jsonError(c, 404, 'Không tìm thấy đường dẫn API.'));

app.onError((err, c) => {
  console.error(err);
  return jsonError(c, 500, 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.');
});

export default app;
