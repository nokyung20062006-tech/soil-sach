import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, api } from '../src/lib/api.js';
import { MAX_INPUT_IMAGE_BYTES, compressImage, uploadImages } from '../src/lib/upload.js';

test('api() ném ApiError 408 khi vượt timeoutMs và hỗ trợ hủy qua external signal', async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const err = new Error('The operation was aborted.');
          err.name = 'AbortError';
          reject(err);
        });
      });

    await assert.rejects(
      () => api('/api/test-timeout', { timeoutMs: 20 }),
      (err) => err instanceof ApiError && err.status === 408 && /quá thời gian/i.test(err.message)
    );

    const extController = new AbortController();
    const pending = api('/api/test-ext-abort', { timeoutMs: 5000, signal: extController.signal });
    extController.abort();
    await assert.rejects(
      () => pending,
      (err) => err instanceof ApiError && err.status === 408
    );

    // AbortError xảy ra khi đang đọc res.json() vẫn phải ném ApiError 408
    globalThis.fetch = async (_url, init) => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: () =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const err = new Error('Body read aborted.');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    });
    await assert.rejects(
      () => api('/api/test-json-abort', { timeoutMs: 20 }),
      (err) => err instanceof ApiError && err.status === 408 && /quá thời gian/i.test(err.message)
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('compressImage() trả nguyên file khi không có DOM và uploadImages() kiểm validate + concurrency + partial success', async () => {
  const smallJpg = new File([new Uint8Array(1024)], 'a.jpg', { type: 'image/jpeg' });
  assert.equal(await compressImage(smallJpg), smallJpg);

  const badType = new File([new Uint8Array(64)], 'doc.gif', { type: 'image/gif' });
  const typeRes = await uploadImages([badType], {
    scope: 'buybacks',
    allowedTypes: ['image/jpeg', 'image/png'],
  });
  assert.deepEqual(typeRes.urls, []);
  assert.equal(typeRes.failedCount, 1);
  assert.match(typeRes.error, /JPG hoặc PNG/);

  const tooBig = { name: 'huge.jpg', type: 'image/jpeg', size: MAX_INPUT_IMAGE_BYTES + 1 };
  const sizeRes = await uploadImages([tooBig], {
    scope: 'community',
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  });
  assert.deepEqual(sizeRes.urls, []);
  assert.equal(sizeRes.failedCount, 1);
  assert.match(sizeRes.error, /15MB/);

  const realFetch = globalThis.fetch;
  let inFlight = 0;
  let maxInFlight = 0;
  const seenEach = [];
  const progressLog = [];

  try {
    globalThis.fetch = async (_url, init) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      const file = init.body.get('file');
      await new Promise((r) => setTimeout(r, 15));
      inFlight -= 1;

      if (file.name === 'fail.jpg') {
        return new Response(JSON.stringify({ error: 'Lỗi tải file giả lập.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ url: `/api/media/community/u1/${file.name}` }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const files = [
      new File([new Uint8Array(10)], '1.jpg', { type: 'image/jpeg' }),
      new File([new Uint8Array(10)], 'fail.jpg', { type: 'image/jpeg' }),
      new File([new Uint8Array(10)], '3.jpg', { type: 'image/jpeg' }),
      new File([new Uint8Array(10)], '4.jpg', { type: 'image/jpeg' }),
      new File([new Uint8Array(10)], '5.jpg', { type: 'image/jpeg' }),
    ];

    const res = await uploadImages(files, {
      scope: 'community',
      allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
      concurrency: 2,
      onEach: (url) => seenEach.push(url),
      onProgress: (done, total) => progressLog.push([done, total]),
    });

    assert.equal(maxInFlight, 2);
    assert.equal(res.urls.length, 4);
    assert.equal(seenEach.length, 4);
    assert.equal(res.failedCount, 1);
    assert.match(res.error, /1\/5 ảnh tải lên thất bại/);
    assert.deepEqual(
      progressLog.map(([d]) => d),
      [1, 2, 3, 4, 5]
    );
    assert.ok(progressLog.every(([, t]) => t === 5));
  } finally {
    globalThis.fetch = realFetch;
  }
});
