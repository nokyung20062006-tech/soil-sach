// Helper thao tác D1 dùng chung trong Cloudflare Worker.

export const nowIso = () => new Date().toISOString();

export function parseJson(raw, fallback = null) {
  if (raw == null || raw === '') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export async function nextCounter(db, name) {
  const row = await db
    .prepare(
      'INSERT INTO counters(name, seq) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET seq = seq + 1 RETURNING seq'
    )
    .bind(name)
    .first();
  return row.seq;
}

export function bumpSyncStmts(db, scopes, now = nowIso()) {
  const unique = [...new Set(Array.isArray(scopes) ? scopes : [scopes])].filter(Boolean);
  return unique.map((scope) =>
    db
      .prepare(
        'INSERT INTO sync_markers(scope, version, updated_at) VALUES (?, 1, ?) ON CONFLICT(scope) DO UPDATE SET version = version + 1, updated_at = excluded.updated_at'
      )
      .bind(scope, now)
  );
}
