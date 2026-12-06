import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../worker/index.js';

test('GET /api/health trả 200 khi DB mock hoạt động', async () => {
  const envMock = {
    DB: {
      prepare: (sql) => ({
        first: async () => {
          assert.equal(sql, 'SELECT 1 AS ok');
          return { ok: 1 };
        },
      }),
    },
  };

  const res = await app.request('/api/health', {}, envMock);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.db, 'ok');
  assert.equal(typeof data.time, 'string');
});

test('GET /api/health trả 200 unconfigured khi chưa truyền DB binding', async () => {
  const res = await app.request('/api/health', {}, {});
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.db, 'unconfigured');
});

test('GET /api/unknown trả 404 JSON tiếng Việt', async () => {
  const res = await app.request('/api/unknown', {}, {});
  assert.equal(res.status, 404);
  const data = await res.json();
  assert.equal(typeof data.error, 'string');
});
