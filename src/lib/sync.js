import { useEffect, useRef } from 'react';

// ponytail: shared Conditional Polling (ETag/304) trên GET /api/sync; nâng cấp lên Durable Objects WebSocket nếu tải tăng.
const subscribers = new Set();
let timer = null;
let inflight = null;
let lastEtag = '';
let latestVersions = null;
let listenersBound = false;

async function syncOnce() {
  if (typeof document === 'undefined' || document.hidden || subscribers.size === 0) return;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const headers = lastEtag ? { 'If-None-Match': lastEtag } : undefined;
      const res = await fetch('/api/sync', { credentials: 'same-origin', headers });
      if (res.status === 304 || !res.ok) return;

      const etag = res.headers.get('etag');
      if (etag) lastEtag = etag;
      const data = await res.json().catch(() => null);
      if (!data?.versions || typeof data.versions !== 'object') return;

      latestVersions = data.versions;
      for (const sub of subscribers) {
        if (!sub.seen) {
          sub.seen = { ...latestVersions };
          continue;
        }
        const changed = sub.scopes.some((scope) => latestVersions[scope] !== sub.seen[scope]);
        sub.seen = { ...latestVersions };
        if (changed) {
          sub.onChangeRef.current?.(latestVersions);
        }
      }
    } catch {
      /* bỏ qua lỗi mạng tạm thời khi polling nền */
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function restartTimer() {
  stopTimer();
  if (typeof document === 'undefined' || document.hidden || subscribers.size === 0) return;
  let ms = 15000;
  for (const sub of subscribers) {
    if (sub.intervalMs > 0 && sub.intervalMs < ms) ms = sub.intervalMs;
  }
  timer = setInterval(syncOnce, ms);
}

function onVisibilityOrFocus() {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    stopTimer();
  } else {
    restartTimer();
    syncOnce();
  }
}

function ensureGlobalListeners() {
  if (listenersBound || typeof document === 'undefined') return;
  listenersBound = true;
  document.addEventListener('visibilitychange', onVisibilityOrFocus);
  window.addEventListener('focus', onVisibilityOrFocus);
}

function cleanupGlobalListeners() {
  if (!listenersBound || subscribers.size > 0 || typeof document === 'undefined') return;
  listenersBound = false;
  document.removeEventListener('visibilitychange', onVisibilityOrFocus);
  window.removeEventListener('focus', onVisibilityOrFocus);
}

export function usePollSync(scopes, onChange, intervalMs = 15000) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const scopesKey = Array.isArray(scopes) ? scopes.join(',') : '';

  useEffect(() => {
    const scopeList = scopesKey ? scopesKey.split(',').filter(Boolean) : [];
    if (!scopeList.length || typeof document === 'undefined') return undefined;

    const sub = {
      scopes: scopeList,
      intervalMs,
      onChangeRef,
      seen: latestVersions ? { ...latestVersions } : null,
    };
    subscribers.add(sub);
    ensureGlobalListeners();
    restartTimer();
    if (!latestVersions && !document.hidden) {
      syncOnce();
    }

    return () => {
      subscribers.delete(sub);
      if (subscribers.size === 0) {
        stopTimer();
        cleanupGlobalListeners();
      } else {
        restartTimer();
      }
    };
  }, [scopesKey, intervalMs]);
}
