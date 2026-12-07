import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { POINTS_MAX_RATIO, POINT_VALUE } from '../../shared/constants.js';
import { api } from './api.js';

export { POINTS_MAX_RATIO, POINT_VALUE };

const POINT_LIFETIME_MONTHS = 12; // Điểm Xanh có hạn 12 tháng

const addMonths = (iso, m) => {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + m);
  return d.toISOString();
};

export const pointsBalance = (user) => {
  if (!user) return 0;
  if (typeof user.pointsBalance === 'number') return user.pointsBalance;
  return (user.points || []).reduce((s, p) => s + p.delta, 0);
};

export const maxPointsFor = (user, subtotal) =>
  Math.max(0, Math.min(pointsBalance(user), Math.floor((subtotal * POINTS_MAX_RATIO) / POINT_VALUE)));

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const userRef = useRef(user);
  userRef.current = user;
  const [authReady, setAuthReady] = useState(false);
  const [demoToolsEnabled, setDemoToolsEnabled] = useState(false);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [modal, setModal] = useState(null); // { mode, onSuccess, error }
  const modalRef = useRef(modal);
  modalRef.current = modal;

  const refresh = useCallback(async () => {
    try {
      const data = await api('/api/auth/me');
      const next = data.user || null;
      userRef.current = next;
      setUser(next);
      setDemoToolsEnabled(Boolean(data.demoToolsEnabled));
      setGoogleOAuthEnabled(Boolean(data.googleOAuthEnabled));
      return next;
    } catch {
      return null;
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('auth_error') === 'google') {
      url.searchParams.delete('auth_error');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      setModal({ mode: 'login', error: 'Đăng nhập Google chưa thành công. Vui lòng thử lại.' });
    }
    refresh();
  }, [refresh]);

  const finishLogin = useCallback((u) => {
    userRef.current = u;
    setUser(u);
    const cb = modalRef.current?.onSuccess;
    setModal(null);
    if (cb) setTimeout(() => cb(u), 0);
  }, []);

  const loginWithGoogle = useCallback(() => {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`);
  }, []);

  const loginDemo = useCallback(async () => {
    const data = await api('/api/auth/demo', { method: 'POST' });
    if (data?.user) finishLogin(data.user);
    return data?.user || null;
  }, [finishLogin]);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      userRef.current = null;
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (patch) => {
    if (!userRef.current) return null;
    const data = await api('/api/account/profile', { method: 'PATCH', body: patch });
    if (data?.user) {
      userRef.current = data.user;
      setUser(data.user);
    }
    return data?.user || null;
  }, []);

  const saveAddresses = useCallback(async (addresses) => {
    if (!userRef.current) return [];
    const data = await api('/api/account/addresses', { method: 'PUT', body: { addresses } });
    if (data?.addresses) {
      setUser((cur) => (cur ? { ...cur, addresses: data.addresses } : cur));
    }
    return data?.addresses || [];
  }, []);

  const toggleFavorite = useCallback(async (sku) => {
    if (!userRef.current) return [];
    const data = await api(`/api/account/favorites/${encodeURIComponent(sku)}`, { method: 'POST' });
    if (data?.favorites) {
      setUser((cur) => (cur ? { ...cur, favorites: data.favorites } : cur));
    }
    return data?.favorites || [];
  }, []);

  // ponytail: giữ shim cục bộ cho Checkout/SellBack/Community tới khi nối API ở T05-T07.
  const updateUser = useCallback((patch) => {
    setUser((cur) => (cur ? { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) } : cur));
  }, []);

  const spendPoints = useCallback((amount, text) => {
    if (!userRef.current || amount <= 0) return;
    setUser((cur) => {
      if (!cur) return cur;
      const entry = { date: new Date().toISOString(), text, delta: -amount, expiresAt: null };
      return {
        ...cur,
        pointsBalance: Math.max(0, pointsBalance(cur) - amount),
        points: [entry, ...(cur.points || [])],
      };
    });
  }, []);

  const addPoints = useCallback((amount, text) => {
    if (!userRef.current || amount <= 0) return;
    const now = new Date().toISOString();
    setUser((cur) => {
      if (!cur) return cur;
      const entry = { date: now, text, delta: amount, expiresAt: addMonths(now, POINT_LIFETIME_MONTHS) };
      return {
        ...cur,
        pointsBalance: pointsBalance(cur) + amount,
        points: [entry, ...(cur.points || [])],
      };
    });
  }, []);

  const requireLogin = useCallback((onSuccess, mode = 'login') => {
    if (userRef.current) {
      onSuccess?.(userRef.current);
      return;
    }
    setModal({ mode, onSuccess });
  }, []);

  const users = useMemo(() => (user ? [user] : []), [user]);

  const value = useMemo(() => ({
    user,
    users,
    authReady,
    demoToolsEnabled,
    googleOAuthEnabled,
    refresh,
    loginWithGoogle,
    loginDemo,
    logout,
    updateProfile,
    saveAddresses,
    updateUser,
    toggleFavorite,
    spendPoints,
    addPoints,
    modal,
    openModal: (mode = 'login') => setModal({ mode }),
    setModalMode: (mode) => setModal((m) => (m ? { ...m, mode } : { mode })),
    closeModal: () => setModal(null),
    requireLogin,
  }), [
    user,
    users,
    authReady,
    demoToolsEnabled,
    googleOAuthEnabled,
    refresh,
    loginWithGoogle,
    loginDemo,
    logout,
    updateProfile,
    saveAddresses,
    updateUser,
    toggleFavorite,
    spendPoints,
    addPoints,
    modal,
    requireLogin,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
