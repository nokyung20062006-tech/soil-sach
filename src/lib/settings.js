import { api } from './api.js';

export const DEFAULT_LOGO_URL = '/logo-new-removebg.png';

let currentLogoUrl = '';
let fetched = false;
const listeners = new Set();

export function getLogoUrl() {
  return currentLogoUrl;
}

export function setLogoUrl(url) {
  currentLogoUrl = typeof url === 'string' ? url : '';
  fetched = true;
  listeners.forEach((cb) => cb(currentLogoUrl));
}

export function subscribeLogo(cb) {
  listeners.add(cb);
  if (!fetched) {
    fetched = true;
    api('/api/settings/logo')
      .then((data) => {
        if (typeof data?.logoUrl === 'string' && data.logoUrl !== currentLogoUrl) {
          currentLogoUrl = data.logoUrl;
          listeners.forEach((fn) => fn(currentLogoUrl));
        }
      })
      .catch(() => {});
  }
  return () => listeners.delete(cb);
}
