import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CATEGORIES } from '../lib/constants.js';
import { useCart } from '../lib/cart.jsx';
import { DEFAULT_LOGO_URL, getLogoUrl, subscribeLogo } from '../lib/settings.js';
import { Avatar, Icon } from './ui.jsx';
import { api } from '../lib/api.js';
import { refreshBooks } from '../lib/books.js';
import { refreshCommunity } from '../lib/community.js';
import { resetDemoData } from '../lib/orders.js';
import { pointsBalance, useAuth } from '../lib/auth.jsx';
import { formatPoints } from '../lib/format.js';
import LoginModal from './LoginModal.jsx';

// Biểu tượng người: chưa đăng nhập → modal; đã đăng nhập → ảnh đại diện + menu (docs/product.md mục 3).
const ACCOUNT_LINKS = [
  ['ho-so', 'Hồ sơ của tôi'],
  ['diem-xanh', 'Điểm Xanh'],
  ['don-hang', 'Đơn hàng của tôi'],
  ['ban-lai-sach', 'Bán lại sách'],
  ['bai-dang', 'Bài đăng của tôi'],
  ['yeu-thich', 'Sách yêu thích'],
  ['dia-chi', 'Địa chỉ giao hàng'],
  ['bao-mat', 'Bảo mật'],
];

function AccountMenu() {
  const { user, openModal, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !e.target.closest('.account-menu') && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!user) {
    return <button className="icon-btn" aria-label="Đăng nhập" onClick={() => openModal('login')}><Icon name="user" /></button>;
  }
  return (
    <div className="account-menu">
      <button className="icon-btn" aria-label="Menu tài khoản" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Avatar user={user} />
      </button>
      {open && (
        <div className="account-menu__list">
          <div className="account-menu__head">
            <strong>{user.displayName}</strong>
            <div className="small muted">@{user.username}</div>
          </div>
          {ACCOUNT_LINKS.map(([k, label]) => (
            <Link key={k} to={`/tai-khoan/${k}`}>
              {label}
              {k === 'diem-xanh' && <span className="points-pill">{formatPoints(pointsBalance(user))}</span>}
            </Link>
          ))}
          {user.role === 'admin' && <Link to="/quan-tri">Quản trị</Link>}
          <button onClick={async () => { await logout(); setOpen(false); navigate('/'); }}>Đăng xuất</button>
        </div>
      )}
    </div>
  );
}

function Header() {
  const { count } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const [logoUrl, setLogoUrl] = useState(() => getLogoUrl());
  const navigate = useNavigate();

  useEffect(() => subscribeLogo(setLogoUrl), []);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    setCatsOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  const submit = (e) => {
    e.preventDefault();
    const term = q.trim().slice(0, 100);
    navigate(term ? `/tim-kiem?tu-khoa=${encodeURIComponent(term)}` : '/tim-kiem');
  };

  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="logo" aria-label="Soil Sách – Trang chủ">
          <img
            src={logoUrl || DEFAULT_LOGO_URL}
            alt="Soil Sách"
            style={logoUrl ? { objectFit: 'contain' } : { transform: 'scale(1.5)' }}
          />
        </Link>
        <nav className={`nav${menuOpen ? ' open' : ''}`} aria-label="Menu chính">
          <NavLink to="/" end>Trang chủ</NavLink>
          <NavLink to="/tat-ca-sach">Tất cả sách</NavLink>
          <div className="nav__dropdown" onMouseEnter={() => setCatsOpen(true)} onMouseLeave={() => setCatsOpen(false)}>
            <button className="nav__trigger" aria-expanded={catsOpen} onClick={() => setCatsOpen((v) => !v)}>Danh mục ▾</button>
            {catsOpen && (
              <div className="nav__menu">
                {CATEGORIES.map((c) => <Link key={c.slug} to={`/${c.slug}`}>{c.name}</Link>)}
              </div>
            )}
          </div>
          <NavLink to="/ban-lai-sach">Bán lại sách cũ</NavLink>
          <NavLink to="/cong-dong">Cộng đồng</NavLink>
          <NavLink to="/ve-chung-toi">Về chúng tôi</NavLink>
        </nav>
        <div className="header__icons">
          <button className="icon-btn" aria-label="Tìm kiếm" onClick={() => setSearchOpen((v) => !v)}><Icon name="search" /></button>
          <AccountMenu />
          <Link className="icon-btn" to="/gio-hang" aria-label={`Giỏ hàng, ${count} cuốn`}>
            <Icon name="cart" />
            {count > 0 && <span className="cart-count">{count}</span>}
          </Link>
          <button className="icon-btn menu-toggle" aria-label="Mở menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <Icon name={menuOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      {searchOpen && (
        <div className="search-bar">
          <form className="container" onSubmit={submit} role="search">
            <input className="input" autoFocus maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên sách, tác giả hoặc mã SOIL-..." aria-label="Tìm kiếm sách" />
            <button className="btn btn--primary" type="submit">Tìm</button>
          </form>
        </div>
      )}
    </header>
  );
}

function Footer() {
  const { demoToolsEnabled, refresh } = useAuth();
  const { clear: clearCart } = useCart();
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    if (!window.confirm('Xóa giỏ hàng, đơn hàng, dữ liệu phát sinh và trả các cuốn sách về trạng thái ban đầu?')) {
      return;
    }
    setResetting(true);
    try {
      await api('/api/demo/reset', { method: 'POST' });
      resetDemoData();
      clearCart();
      await Promise.all([refreshBooks(), refreshCommunity(), refresh()]);
      navigate('/');
    } catch (err) {
      window.alert(err?.message || 'Không thể đặt lại dữ liệu demo.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <div className="footer__brand">Soil Sách</div>
            <p style={{ margin: '4px 0 16px', opacity: 0.85 }}>Sách cũ, chuyện mới.</p>
            <p className="small" style={{ opacity: 0.85, margin: '0 0 4px' }}>
              Email: <a href="mailto:hello@soilsach.example">hello@soilsach.example</a>
            </p>
            <p className="small" style={{ opacity: 0.85, margin: 0 }}>
              Hotline: <a href="tel:0900000000">0900 000 000</a>
            </p>
          </div>
          <div>
            <h4>Mua sách</h4>
            <ul>
              <li><Link to="/tat-ca-sach">Tất cả sách</Link></li>
              <li><Link to="/theo-doi-don-hang">Theo dõi đơn hàng</Link></li>
              <li><Link to="/dieu-khoan#doi-tra">Chính sách đổi trả</Link></li>
              <li><Link to="/dieu-khoan#giao-hang">Vận chuyển</Link></li>
            </ul>
          </div>
          <div>
            <h4>Soil Sách</h4>
            <ul>
              <li><Link to="/ve-chung-toi">Về chúng tôi</Link></li>
              <li><Link to="/ban-lai-sach">Bán lại sách cũ</Link></li>
              <li><Link to="/cong-dong">Cộng đồng</Link></li>
              <li><Link to="/lien-he">Liên hệ</Link></li>
            </ul>
          </div>
          <div>
            <h4>Thông tin</h4>
            <ul>
              <li><Link to="/dieu-khoan">Điều khoản và Điều kiện</Link></li>
              <li>Facebook: Soil Sách</li>
              <li>Instagram: @soilsach.vn</li>
              <li>TikTok: @soilsach.vn</li>
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          © {new Date().getFullYear()} Soil Sách · Sách cũ, chuyện mới.
          {demoToolsEnabled && (
            <>
              {' · '}
              <button
                type="button"
                className="link-btn"
                style={{ color: 'inherit', fontSize: 'inherit' }}
                disabled={resetting}
                onClick={handleReset}
              >
                {resetting ? 'Đang đặt lại...' : 'Đặt lại dữ liệu demo'}
              </button>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <Header />
      <main><Outlet /></main>
      <Footer />
      <LoginModal />
    </>
  );
}
