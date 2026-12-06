// Helper HTTP gọn nhẹ cho Cloudflare Worker (JSON error & parse body an toàn).

export function jsonError(c, status, error, fieldErrors) {
  return c.json(fieldErrors ? { error, fieldErrors } : { error }, status);
}

export async function readJson(c) {
  try {
    const body = await c.req.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}
