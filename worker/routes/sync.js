import { Hono } from 'hono';
import { nowIso } from '../lib/db.js';
import { jsonError } from '../lib/http.js';

function etagMatches(ifNoneMatch, etag) {
  if (!ifNoneMatch || !etag) return false;
  const clean = (s) => s.trim().replace(/^W\//, '');
  const target = clean(etag);
  return ifNoneMatch.split(',').some((tag) => clean(tag) === target || tag.trim() === '*');
}

const syncRoutes = new Hono();

syncRoutes.get('/', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }

  const res = await c.env.DB
    .prepare('SELECT scope, version, updated_at FROM sync_markers ORDER BY scope')
    .all();
  const rows = res?.results || [];

  const versions = {};
  let updatedAt = '';
  for (const row of rows) {
    versions[row.scope] = Number(row.version ?? 1);
    if (row.updated_at && row.updated_at > updatedAt) {
      updatedAt = row.updated_at;
    }
  }
  if (!updatedAt) updatedAt = nowIso();

  const etag = `"sync-${rows.map((r) => `${r.scope}:${r.version}`).join(';')}"`;
  if (etagMatches(c.req.header('If-None-Match'), etag)) {
    return c.body(null, 304, { ETag: etag, 'Cache-Control': 'no-store' });
  }

  c.header('ETag', etag);
  c.header('Cache-Control', 'no-store');
  return c.json({ versions, updatedAt });
});

export default syncRoutes;
