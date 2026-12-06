import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// Tài khoản demo lưu trong localStorage – docs/product.md mục 3, docs/page-specs.md mục 4.
// Mật khẩu demo chỉ lưu để mô phỏng, không dùng cho mục đích thật.
const USERS_KEY = 'soil-sach:users';
const SESSION_KEY = 'soil-sach:session';
export const POINT_VALUE = 1000; // 1 Điểm Xanh = 1.000đ
export const POINTS_MAX_RATIO = 0.2; // tối đa 20% tiền sách mỗi đơn
const POINT_LIFETIME_MONTHS = 12; // [TBD: xác nhận thời hạn]

const addMonths = (iso, m) => {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + m);
  return d.toISOString();
};

// Tài khoản demo dùng cho nút Google/Facebook. Tên lấy từ thành viên mẫu ở docs/page-specs.md mục 3.9.
const DEMO_USER_ID = 'demo-minhanh';
const makeDemoUser = () => {
  const now = new Date().toISOString();
  return {
    id: DEMO_USER_ID,
    name: 'Nguyễn Minh Anh',
    displayName: 'Minh Anh',
    username: 'minhanh',
    email: 'minhanh@demo.soilsach',
    password: null,
    phone: '',
    bio: '',
    favCategories: [],
    publicShelf: false,
    joinedAt: '2026-03-01T00:00:00.000Z',
    favorites: [],
    points: [{ date: now, text: 'Điểm demo ban đầu', delta: 30, expiresAt: addMonths(now, POINT_LIFETIME_MONTHS) }],
  };
};

const read = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

export const pointsBalance = (user) => (user?.points || []).reduce((s, p) => s + p.delta, 0);
export const maxPointsFor = (user, subtotal) => Math.max(0, Math.min(pointsBalance(user), Math.floor((subtotal * POINTS_MAX_RATIO) / POINT_VALUE)));

const slugUser = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20);

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [users, setUsers] = useState(() => read(USERS_KEY, []));
  const [sessionId, setSessionId] = useState(() => read(SESSION_KEY, null));
  const [modal, setModal] = useState(null); // { mode, onSuccess }
  // Giữ id phiên hiện tại đồng bộ để hành động ngay sau đăng nhập ghi đúng tài khoản.
  const sessionRef = useRef(sessionId);

  useEffect(() => localStorage.setItem(USERS_KEY, JSON.stringify(users)), [users]);
  useEffect(() => {
    if (sessionId) localStorage.setItem(SESSION_KEY, JSON.stringify(sessionId));
    else localStorage.removeItem(SESSION_KEY);
  }, [sessionId]);

  const user = users.find((u) => u.id === sessionId) || null;

  const finish = useCallback((u) => {
    sessionRef.current = u.id;
    setSessionId(u.id);
    const cb = modal?.onSuccess;
    setModal(null);
    if (cb) setTimeout(() => cb(u), 0);
  }, [modal]);

  const login = useCallback((email, password) => {
    const u = users.find((x) => x.email === email.trim().toLowerCase());
    if (!u || u.password !== password) return { error: 'Email hoặc mật khẩu chưa đúng. Thử lại hoặc đặt lại mật khẩu.' };
    finish(u);
    return {};
  }, [users, finish]);

  const signup = useCallback((name, email, password) => {
    const mail = email.trim().toLowerCase();
    if (users.some((x) => x.email === mail)) return { error: 'exists' };
    let base = slugUser(name) || 'ban_doc';
    if (base.length < 3) base = `${base}_sach`;
    let username = base;
    for (let i = 2; users.some((x) => x.username === username); i++) username = `${base.slice(0, 17)}_${i}`;
    const u = {
      id: `u-${Date.now()}`, name: name.trim(), displayName: name.trim(), username, email: mail, password,
      phone: '', bio: '', favCategories: [], publicShelf: false, joinedAt: new Date().toISOString(), favorites: [], points: [],
    };
    setUsers((cur) => [...cur, u]);
    finish(u);
    return {};
  }, [users, finish]);

  // Bản demo: Google/Facebook không gọi dịch vụ thật, đăng nhập bằng tài khoản demo.
  const loginDemo = useCallback(() => {
    let u = users.find((x) => x.id === DEMO_USER_ID);
    if (!u) {
      u = makeDemoUser();
      setUsers((cur) => [...cur, u]);
    }
    finish(u);
  }, [users, finish]);

  const logout = useCallback(() => {
    sessionRef.current = null;
    setSessionId(null);
  }, []);

  const updateUser = useCallback((patch) => {
    const id = sessionRef.current;
    setUsers((cur) => cur.map((u) => (u.id === id ? { ...u, ...(typeof patch === 'function' ? patch(u) : patch) } : u)));
  }, []);

  const toggleFavorite = useCallback((sku) => {
    updateUser((u) => ({ favorites: u.favorites.includes(sku) ? u.favorites.filter((s) => s !== sku) : [...u.favorites, sku] }));
  }, [updateUser]);

  const spendPoints = useCallback((amount, text) => {
    if (amount > 0) updateUser((u) => ({ points: [...u.points, { date: new Date().toISOString(), text, delta: -amount, expiresAt: null }] }));
  }, [updateUser]);

  // Cộng điểm (ví dụ khi thu mua hoàn tất), hạn dùng 12 tháng theo Điều khoản mục 8.
  const addPoints = useCallback((amount, text) => {
    if (amount > 0) {
      const now = new Date().toISOString();
      updateUser((u) => ({ points: [...u.points, { date: now, text, delta: amount, expiresAt: addMonths(now, POINT_LIFETIME_MONTHS) }] }));
    }
  }, [updateUser]);

  // Mở modal; onSuccess chạy sau khi đăng nhập xong (làm tiếp hành động đang dở).
  const requireLogin = useCallback((onSuccess, mode = 'login') => {
    if (user) {
      onSuccess?.(user);
      return;
    }
    setModal({ mode, onSuccess });
  }, [user]);

  const value = useMemo(() => ({
    user, users, login, signup, loginDemo, logout, updateUser, toggleFavorite, spendPoints, addPoints,
    modal, openModal: (mode = 'login') => setModal({ mode }), setModalMode: (mode) => setModal((m) => (m ? { ...m, mode } : { mode })), closeModal: () => setModal(null), requireLogin,
  }), [user, users, login, signup, loginDemo, logout, updateUser, toggleFavorite, spendPoints, addPoints, modal, requireLogin]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
