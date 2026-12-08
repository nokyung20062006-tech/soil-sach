// Tiện ích nén ảnh bằng <canvas> (không phụ thuộc thư viện ngoài) và tải lên theo pool giới hạn đồng thời.
import { api } from './api.js';

export const MAX_INPUT_IMAGE_BYTES = 15 * 1024 * 1024;

function loadImageFallback(file) {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ source: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không thể đọc ảnh.'));
    };
    img.src = url;
  });
}

export async function compressImage(file, { maxDim = 1600, quality = 0.82, skipUnderBytes = 350 * 1024 } = {}) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return file;
  }

  let bitmap = null;
  let objectUrl = '';
  let source = null;
  let w = 0;
  let h = 0;

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file);
        source = bitmap;
        w = bitmap.width;
        h = bitmap.height;
      } catch {
        bitmap = null;
      }
    }
    if (!source) {
      const loaded = await loadImageFallback(file);
      source = loaded.source;
      w = loaded.width;
      h = loaded.height;
      objectUrl = loaded.url;
    }

    if (!w || !h) return file;
    if (Math.max(w, h) <= maxDim && file.size <= skipUnderBytes) return file;

    const scale = Math.min(1, maxDim / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && (blob.size < file.size || Math.max(w, h) > maxDim)) {
      const baseName = (file.name || 'image').replace(/\.[^.]+$/, '') || 'image';
      return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
    }
    return file;
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

function formatTypeError(allowedSet) {
  if (allowedSet.has('image/webp')) {
    return 'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG hoặc WebP.';
  }
  return 'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG hoặc PNG.';
}

export async function uploadImages(
  files,
  {
    scope,
    sku,
    maxBytes = 5 * 1024 * 1024,
    maxInputBytes = MAX_INPUT_IMAGE_BYTES,
    allowedTypes,
    maxDim = 1600,
    concurrency = 3,
    onEach,
    onProgress,
    timeoutMs = 45000,
  } = {}
) {
  const list = Array.from(files || []);
  if (!list.length) return { urls: [], failedCount: 0, error: '' };

  const allowedSet =
    allowedTypes instanceof Set ? allowedTypes : Array.isArray(allowedTypes) ? new Set(allowedTypes) : null;

  const invalidType = allowedSet ? list.filter((f) => !allowedSet.has(f.type)) : [];
  if (invalidType.length) {
    return { urls: [], failedCount: invalidType.length, error: formatTypeError(allowedSet) };
  }
  const tooLarge = list.filter((f) => f.size > maxInputBytes);
  if (tooLarge.length) {
    const maxInputMB = Math.round(maxInputBytes / (1024 * 1024));
    return { urls: [], failedCount: tooLarge.length, error: `Ảnh gốc quá lớn (tối đa ${maxInputMB}MB).` };
  }

  const totalCount = list.length;
  const workerCount = Math.max(1, Math.min(concurrency, totalCount));
  const results = new Array(totalCount);
  let nextIdx = 0;
  let doneCount = 0;

  async function uploadOne(file) {
    const compressed = await compressImage(file, { maxDim });
    if (compressed.size > maxBytes) {
      const maxMB = Math.round(maxBytes / (1024 * 1024));
      throw new Error(`Ảnh sau khi nén vẫn vượt quá ${maxMB}MB.`);
    }
    const fd = new FormData();
    fd.append('scope', scope);
    if (sku) fd.append('sku', sku);
    fd.append('file', compressed);
    const res = await api('/api/uploads', { method: 'POST', body: fd, timeoutMs });
    onEach?.(res.url);
    return res.url;
  }

  async function worker() {
    while (nextIdx < totalCount) {
      const idx = nextIdx++;
      try {
        const url = await uploadOne(list[idx]);
        results[idx] = { status: 'fulfilled', value: url };
      } catch (err) {
        results[idx] = { status: 'rejected', reason: err };
      } finally {
        doneCount += 1;
        onProgress?.(doneCount, totalCount);
      }
    }
  }

  await Promise.allSettled(Array.from({ length: workerCount }, () => worker()));

  const urls = results.filter((r) => r?.status === 'fulfilled').map((r) => r.value);
  const failed = results.filter((r) => r?.status === 'rejected');
  const failedCount = failed.length;
  let error = '';
  if (failedCount > 0) {
    const firstMsg = failed[0]?.reason?.message || 'Không thể tải ảnh lên.';
    error = failedCount === totalCount ? firstMsg : `${failedCount}/${totalCount} ảnh tải lên thất bại (${firstMsg}).`;
  }
  return { urls, failedCount, error };
}
