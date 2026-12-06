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
  const { body, headers, ...rest } = options;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...rest,
    headers: {
      ...(!isForm && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: !isForm && body !== undefined && typeof body !== 'string' ? JSON.stringify(body) : body,
  });

  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    throw new ApiError(data?.error || `Đã xảy ra lỗi (${res.status}).`, res.status, data?.fieldErrors || null);
  }
  return data;
}
