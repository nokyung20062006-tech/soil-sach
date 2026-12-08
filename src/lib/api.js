// Fetch wrapper gọn nhẹ gọi Backend Worker (/api/*) dùng cookie HttpOnly same-origin.

export class ApiError extends Error {
  constructor(message, status, fieldErrors = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export async function api(path, options = {}) {
  const { body, headers, timeoutMs: optTimeoutMs, signal: extSignal, ...rest } = options;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const timeoutMs = optTimeoutMs ?? (isForm ? 45000 : 25000);
  const controller = new AbortController();
  const onExtAbort = () => controller.abort();

  if (extSignal) {
    if (extSignal.aborted) controller.abort();
    else extSignal.addEventListener('abort', onExtAbort, { once: true });
  }
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(path, {
      credentials: 'same-origin',
      ...rest,
      signal: controller.signal,
      headers: {
        ...(!isForm && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: !isForm && body !== undefined && typeof body !== 'string' ? JSON.stringify(body) : body,
    });

    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json')
      ? await res.json().catch((e) => {
          if (e?.name === 'AbortError') throw e;
          return null;
        })
      : null;

    if (!res.ok) {
      throw new ApiError(data?.error || `Đã xảy ra lỗi (${res.status}).`, res.status, data?.fieldErrors || null);
    }
    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError('Kết nối quá thời gian. Vui lòng kiểm tra mạng và thử lại.', 408);
    }
    throw err;
  } finally {
    if (timer !== null) clearTimeout(timer);
    extSignal?.removeEventListener('abort', onExtAbort);
  }
}
