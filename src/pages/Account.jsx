import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import BookCard from '../components/BookCard.jsx';
import { Avatar, ConfirmDialog, Icon } from '../components/ui.jsx';
import { POINT_VALUE, POINTS_MAX_RATIO, pointsBalance, useAuth } from '../lib/auth.jsx';
import { bookBySku } from '../lib/books.js';
import { useCart } from '../lib/cart.jsx';
import { CATEGORIES } from '../lib/constants.js';
import { formatDate, formatMoney } from '../lib/format.js';
import { ORDER_STEPS, isValidPhone, ordersForUser } from '../lib/orders.js';
import { BuybackRequests } from './SellBack.jsx';
import { PostComposer, TypeTag } from '../components/Community.jsx';
import { commentsOf, deletePost, postsByAuthor, useCommunity } from '../lib/community.js';

// Tài khoản – docs/page-specs.md mục 4.4–4.7.
const SECTIONS = [
  ['ho-so', 'Hồ sơ của tôi'],
  ['diem-xanh', 'Điểm Xanh'],
  ['don-hang', 'Đơn hàng của tôi'],
  ['ban-lai-sach', 'Bán lại sách'],
  ['bai-dang', 'Bài đăng của tôi'],
  ['yeu-thich', 'Sách yêu thích'],
  ['dia-chi', 'Địa chỉ giao hàng'],
  ['bao-mat', 'Bảo mật'],
];

const EMPTY_TEXT = 'Bạn chưa có hoạt động nào. Đọc xong một cuốn sách là bạn có thể chia sẻ cảm nhận ngay.';

function Saved({ show }) {
  return show ? <span className="ok-text small" role="status">Đã lưu thay đổi.</span> : null;
}

// 4.5 Hồ sơ của tôi
function Profile({ setDirty }) {
  const { user, users, updateUser } = useAuth();
  const pick = (u) => ({
    displayName: u.displayName, username: u.username, bio: u.bio, favCategories: u.favCategories,
    name: u.name, email: u.email, phone: u.phone, publicShelf: u.publicShelf, avatar: u.avatar || '',
  });
  const [form, setForm] = useState(() => pick(user));
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(pick(user));

  useEffect(() => {
    setDirty(dirty);
  }, [dirty, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setSaved(false);
  };

  const onAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setErrors((x) => ({ ...x, avatar: 'Chỉ nhận ảnh JPG hoặc PNG.' }));
    if (file.size > 2 * 1024 * 1024) return setErrors((x) => ({ ...x, avatar: 'Ảnh vượt quá 2MB, vui lòng chọn ảnh nhỏ hơn.' }));
    const reader = new FileReader();
    reader.onload = () => set('avatar', reader.result);
    reader.readAsDataURL(file);
    return undefined;
  };

  const save = (e) => {
    e.preventDefault();
    const err = {};
    const dn = form.displayName.trim();
    if (dn.length < 2 || dn.length > 40) err.displayName = 'Tên hiển thị cần từ 2 đến 40 ký tự.';
    if (!/^[a-z0-9_]{3,20}$/.test(form.username)) err.username = 'Tên đăng nhập gồm chữ thường, số, dấu gạch dưới; từ 3 đến 20 ký tự.';
    else if (users.some((u) => u.id !== user.id && u.username === form.username)) err.username = 'Tên đăng nhập này đã có người dùng. Bạn thử tên khác nhé.';
    if (form.bio.length > 150) err.bio = 'Giới thiệu tối đa 150 ký tự.';
    if (!form.name.trim()) err.name = 'Vui lòng nhập họ và tên.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) err.email = 'Email chưa đúng định dạng.';
    else if (users.some((u) => u.id !== user.id && u.email === form.email.trim().toLowerCase())) err.email = 'Email này đã có tài khoản.';
    if (form.phone.trim() && !isValidPhone(form.phone)) err.phone = 'Số điện thoại chưa đúng định dạng.';
    setErrors(err);
    if (Object.keys(err).length) return;
    updateUser({ ...form, displayName: dn, name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim() });
    setSaved(true);
  };

  const field = (k, label, props = {}, hint) => (
    <div className={`field${errors[k] ? ' field--error' : ''}`}>
      <label htmlFor={`p-${k}`}>{label}</label>
      <input id={`p-${k}`} className="input" value={form[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={Boolean(errors[k])} {...props} />
      {errors[k] ? <p className="field__error" role="alert">{errors[k]}</p> : hint && <p className="small muted" style={{ margin: '4px 0 0' }}>{hint}</p>}
    </div>
  );

  return (
    <form onSubmit={save} noValidate>
      <h2>Hồ sơ của tôi</h2>
      <h3 className="form-subhead">Thông tin công khai</h3>
      <div className="avatar-row">
        <Avatar user={{ ...user, ...form }} large />
        <div>
          <label className="btn btn--small" style={{ cursor: 'pointer' }}>
            Chọn ảnh đại diện
            <input type="file" accept="image/jpeg,image/png" onChange={onAvatar} hidden />
          </label>
          {form.avatar && <button type="button" className="link-btn small" style={{ marginLeft: 12 }} onClick={() => set('avatar', '')}>Xóa ảnh</button>}
          <p className="small muted" style={{ margin: '6px 0 0' }}>JPG hoặc PNG, tối đa 2MB. Để trống thì dùng chữ cái đầu.</p>
          {errors.avatar && <p className="field__error" role="alert">{errors.avatar}</p>}
        </div>
      </div>
      <div className="form-grid form-grid--2">
        {field('displayName', 'Tên hiển thị *', { maxLength: 40 })}
        {field('username', 'Tên đăng nhập *', { maxLength: 20, onChange: (e) => set('username', e.target.value.toLowerCase()) }, `Hồ sơ công khai: /u/${form.username || '...'}`)}
      </div>
      <div className={`field${errors.bio ? ' field--error' : ''}`} style={{ marginTop: 14 }}>
        <label htmlFor="p-bio">Giới thiệu</label>
        <textarea id="p-bio" className="input" rows={2} maxLength={150} value={form.bio} onChange={(e) => set('bio', e.target.value)} />
        <p className="small muted" style={{ margin: '4px 0 0', textAlign: 'right' }}>{form.bio.length}/150</p>
      </div>
      <fieldset className="filter-group" style={{ borderTop: 'none', paddingTop: 4 }}>
        <legend>Thể loại yêu thích (tối đa 3)</legend>
        <div className="chips">
          {CATEGORIES.map((c) => {
            const on = form.favCategories.includes(c.name);
            const full = !on && form.favCategories.length >= 3;
            return (
              <button type="button" key={c.slug} className={`chip${on ? ' active' : ''}`} aria-pressed={on} disabled={full} style={full ? { opacity: 0.45 } : undefined}
                onClick={() => set('favCategories', on ? form.favCategories.filter((x) => x !== c.name) : [...form.favCategories, c.name])}>
                {c.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      <h3 className="form-subhead">Thông tin riêng tư <span className="small muted" style={{ fontWeight: 400 }}>(không hiển thị công khai)</span></h3>
      <div className="form-grid form-grid--2">
        {field('name', 'Họ và tên *', { autoComplete: 'name' })}
        {field('email', 'Email *', { type: 'email', autoComplete: 'email' })}
        {field('phone', 'Số điện thoại', { type: 'tel', autoComplete: 'tel' }, 'Dùng để tra cứu đơn và liên hệ.')}
      </div>
      <label className="check" style={{ marginTop: 14 }}>
        <input type="checkbox" checked={form.publicShelf} onChange={(e) => set('publicShelf', e.target.checked)} />
        Cho phép xem kệ sách công khai
      </label>

      <div className="cta-row" style={{ alignItems: 'center' }}>
        <button type="submit" className="btn btn--primary">Lưu thay đổi</button>
        <button type="button" className="btn" onClick={() => { setForm(pick(user)); setErrors({}); }} disabled={!dirty}>Hủy</button>
        <Saved show={saved && !dirty} />
      </div>
    </form>
  );
}

// 4.6 Điểm Xanh
function Points() {
  const { user } = useAuth();
  const balance = pointsBalance(user);
  return (
    <>
      <h2>Điểm Xanh</h2>
      <div className="points-hero">
        <div>
          <div className="points-hero__num">{balance}</div>
          <div className="muted">Điểm Xanh · tương đương {formatMoney(balance * POINT_VALUE)}</div>
        </div>
        <Link to="/tat-ca-sach" className="btn btn--primary">Mua sách</Link>
      </div>
      <p className="small muted">Điểm Xanh dùng tối đa {POINTS_MAX_RATIO * 100}% giá trị sách mỗi đơn, không đổi thành tiền mặt.</p>
      <h3 style={{ marginTop: 24 }}>Lịch sử</h3>
      {user.points.length === 0 ? (
        <p className="muted">{EMPTY_TEXT}</p>
      ) : (
        <div className="table-wrap">
          <table className="spec-table data-table">
            <thead><tr><th>Ngày</th><th>Nội dung</th><th>Điểm</th><th>Hạn dùng</th></tr></thead>
            <tbody>
              {[...user.points].reverse().map((p, i) => (
                <tr key={i}>
                  <td>{formatDate(p.date)}</td>
                  <td>{p.text}</td>
                  <td className={p.delta > 0 ? 'ok-text' : ''} style={{ fontWeight: 700 }}>{p.delta > 0 ? `+${p.delta}` : `−${-p.delta}`}</td>
                  <td>{p.expiresAt ? formatDate(p.expiresAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// Đơn hàng của tôi
function Orders() {
  const { user } = useAuth();
  const orders = ordersForUser(user.id);
  return (
    <>
      <h2>Đơn hàng của tôi</h2>
      {orders.length === 0 ? (
        <div className="empty" style={{ padding: '24px 0' }}>
          <p className="muted">Bạn chưa có đơn hàng nào.</p>
          <Link className="btn btn--primary" to="/tat-ca-sach">Khám phá sách</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o.code}>
              <div>
                <strong>{o.code}</strong>
                <div className="small muted">{formatDate(o.createdAt, true)} · {o.items.length} cuốn</div>
                <div className="small">{o.items.map((b) => b.title).join(', ')}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="price">{formatMoney(o.total)}</div>
                <div className="small ok-text">{o.paymentConfirmed ? ORDER_STEPS[o.status].name : 'Đang chờ thanh toán'}</div>
                <Link className="small" to={`/theo-doi-don-hang?ma=${o.code}`}>Xem chi tiết</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// Sách yêu thích
function Favorites() {
  const { user, toggleFavorite } = useAuth();
  const cart = useCart();
  const [msg, setMsg] = useState('');
  const books = user.favorites.map(bookBySku).filter(Boolean);
  return (
    <>
      <h2>Sách yêu thích</h2>
      {msg && <p className="ok-text small" role="status">{msg} <Link to="/gio-hang">Xem giỏ hàng</Link></p>}
      {books.length === 0 ? (
        <p className="muted">Bạn chưa lưu cuốn sách nào. Bấm ♡ trên trang chi tiết sách để lưu vào đây.</p>
      ) : (
        <div className="book-grid book-grid--3">
          {books.map((b) => (
            <div key={b.sku}>
              <BookCard book={b} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                {b.available && (
                  <button className="btn btn--small" onClick={() => setMsg(cart.add(b) === 'exists' ? 'Cuốn này đã có trong giỏ của bạn rồi nhé.' : 'Đã thêm sách vào giỏ hàng của bạn!')}>Thêm vào giỏ</button>
                )}
                <button className="link-btn small" onClick={() => toggleFavorite(b.sku)}>Bỏ lưu</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// Địa chỉ giao hàng – tối đa 3, chọn mặc định
const EMPTY_ADDR = { name: '', phone: '', province: '', district: '', ward: '', address: '' };
function Addresses() {
  const { user, updateUser } = useAuth();
  const list = user.addresses || [];
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});

  const save = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = 'Vui lòng nhập họ và tên.';
    if (!isValidPhone(form.phone)) err.phone = 'Số điện thoại chưa đúng định dạng.';
    if (!form.province.trim() || !form.address.trim()) err.address = 'Vui lòng chọn tỉnh/thành phố và nhập địa chỉ cụ thể.';
    setErrors(err);
    if (Object.keys(err).length) return;
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    const next = clean.id ? list.map((a) => (a.id === clean.id ? clean : a)) : [...list, { ...clean, id: `a-${Date.now()}`, isDefault: list.length === 0 }];
    updateUser({ addresses: next });
    setForm(null);
  };

  const setDefault = (id) => updateUser({ addresses: list.map((a) => ({ ...a, isDefault: a.id === id })) });
  const remove = (id) => {
    const rest = list.filter((a) => a.id !== id);
    if (rest.length && !rest.some((a) => a.isDefault)) rest[0] = { ...rest[0], isDefault: true };
    updateUser({ addresses: rest });
  };

  const input = (k, label) => (
    <div className="field">
      <label htmlFor={`addr-${k}`}>{label}</label>
      <input id={`addr-${k}`} className="input" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
      {errors[k] && <p className="field__error" role="alert">{errors[k]}</p>}
    </div>
  );

  return (
    <>
      <h2>Địa chỉ giao hàng</h2>
      <p className="small muted">Lưu tối đa 3 địa chỉ. Địa chỉ mặc định được điền sẵn ở bước Thanh toán.</p>
      <ul className="order-list">
        {list.map((a) => (
          <li key={a.id}>
            <div>
              <strong>{a.name}</strong> · {a.phone} {a.isDefault && <span className="badge badge--new" style={{ marginLeft: 6 }}>Mặc định</span>}
              <div className="small muted">{[a.address, a.ward, a.district, a.province].filter(Boolean).join(', ')}</div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {!a.isDefault && <button className="link-btn small" onClick={() => setDefault(a.id)}>Đặt làm mặc định</button>}
              <button className="link-btn small" onClick={() => { setForm(a); setErrors({}); }}>Sửa</button>
              <button className="link-btn small" onClick={() => remove(a.id)}>Xóa</button>
            </div>
          </li>
        ))}
      </ul>
      {form ? (
        <form className="panel" onSubmit={save} noValidate style={{ marginTop: 16 }}>
          <div className="form-grid form-grid--2">
            {input('name', 'Họ và tên người nhận *')}
            {input('phone', 'Số điện thoại *')}
            {input('province', 'Tỉnh/Thành phố *')}
            {input('district', 'Quận/Huyện')}
            {input('ward', 'Phường/Xã')}
            {input('address', 'Địa chỉ cụ thể *')}
          </div>
          <div className="cta-row" style={{ marginBottom: 0 }}>
            <button type="submit" className="btn btn--primary">Lưu địa chỉ</button>
            <button type="button" className="btn" onClick={() => setForm(null)}>Hủy</button>
          </div>
        </form>
      ) : (
        list.length < 3 && <button className="btn" style={{ marginTop: 16 }} onClick={() => { setForm({ ...EMPTY_ADDR, name: user.name, phone: user.phone }); setErrors({}); }}>+ Thêm địa chỉ</button>
      )}
    </>
  );
}

// Bảo mật: đổi mật khẩu (demo), đăng xuất
function Security() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [pw, setPw] = useState({ current: '', next: '' });
  const [msg, setMsg] = useState(null);
  const social = user.password === null;

  const change = (e) => {
    e.preventDefault();
    if (!social && pw.current !== user.password) return setMsg({ error: 'Mật khẩu hiện tại chưa đúng.' });
    if (pw.next.length < 8) return setMsg({ error: 'Mật khẩu cần ít nhất 8 ký tự.' });
    updateUser({ password: pw.next });
    setPw({ current: '', next: '' });
    return setMsg({ ok: 'Đã lưu thay đổi.' });
  };

  return (
    <>
      <h2>Bảo mật</h2>
      <form className="panel" onSubmit={change} noValidate style={{ maxWidth: 440 }}>
        <h3>Đổi mật khẩu <span className="demo-tag">Demo</span></h3>
        {social && <p className="small muted">Tài khoản đăng nhập bằng Google/Facebook (demo). Bạn có thể đặt mật khẩu để đăng nhập bằng email.</p>}
        <div style={{ display: 'grid', gap: 12 }}>
          {!social && (
            <div className="field"><label htmlFor="pw-cur">Mật khẩu hiện tại</label>
              <input id="pw-cur" type="password" className="input" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
          )}
          <div className="field"><label htmlFor="pw-new">Mật khẩu mới</label>
            <input id="pw-new" type="password" className="input" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <p className="small muted" style={{ margin: '4px 0 0' }}>Ít nhất 8 ký tự.</p></div>
          {msg?.error && <p className="field__error" role="alert" style={{ margin: 0 }}>{msg.error}</p>}
          {msg?.ok && <p className="ok-text small" role="status" style={{ margin: 0 }}>{msg.ok}</p>}
          <button type="submit" className="btn btn--primary">Lưu mật khẩu</button>
        </div>
      </form>
      <button className="btn" onClick={() => { logout(); navigate('/'); }}>Đăng xuất</button>
    </>
  );
}

// Bài đăng của tôi – danh sách bài, có nút sửa và xóa (mục 4.4).
function MyPosts() {
  const { user } = useAuth();
  const { posts, comments } = useCommunity();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [msg, setMsg] = useState('');
  const mine = postsByAuthor(posts, user.id);
  return (
    <>
      <div className="section-head" style={{ marginBottom: 12 }}>
        <h2>Bài đăng của tôi</h2>
        <Link className="btn btn--small" to="/cong-dong">Xem cộng đồng</Link>
      </div>
      {msg && <p className="ok-text small" role="status">{msg}</p>}
      {mine.length === 0 ? (
        <p className="muted">{EMPTY_TEXT}</p>
      ) : (
        <ul className="my-posts">
          {mine.map((p) => (
            <li key={p.id} className="panel">
              <div className="my-posts__meta small muted">
                <TypeTag type={p.type} /> Đăng ngày {formatDate(p.createdAt)} · {p.likedBy.length} lượt thích · {commentsOf(comments, p.id).length} bình luận
              </div>
              <Link to={`/cong-dong/${p.id}`} className="post__link">
                {p.title && <strong>{p.title}</strong>}
                <p className="post__body post__body--clamp" style={{ margin: '4px 0 0' }}>{p.body}</p>
              </Link>
              <div className="cta-row" style={{ margin: '12px 0 0' }}>
                <button type="button" className="btn btn--small" onClick={() => setEditing(p)}>Sửa</button>
                <button type="button" className="btn btn--small" onClick={() => setRemoving(p)}>Xóa</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <PostComposer post={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setMsg('Đã lưu thay đổi.'); }} />}
      {removing && (
        <ConfirmDialog
          title="Xóa bài đăng?" message="Bài đăng và toàn bộ bình luận sẽ bị xóa, không khôi phục được."
          confirmLabel="Xóa bài" cancelLabel="Giữ lại" onCancel={() => setRemoving(null)}
          onConfirm={() => { deletePost(removing.id, user.id); setRemoving(null); setMsg('Đã xóa bài đăng.'); }}
        />
      )}
    </>
  );
}

export default function Account() {
  const { section } = useParams();
  const { user, requireLogin } = useAuth();
  const navigate = useNavigate();
  const [dirty, setDirty] = useState(false);

  // Chưa đăng nhập: mở modal đăng nhập.
  useEffect(() => {
    if (!user) requireLogin();
  }, [user, requireLogin]);

  // Cảnh báo khi rời trang với hồ sơ chưa lưu.
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  if (!user) {
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="user" /></div>
          <h1>Tài khoản</h1>
          <p className="muted">Đăng nhập để lưu sách yêu thích, dùng Điểm Xanh và theo dõi đơn hàng.</p>
          <button className="btn btn--primary" onClick={() => requireLogin()}>Đăng nhập</button>
        </div>
      </div>
    );
  }

  const current = section || 'ho-so';
  const guard = (e) => {
    if (dirty && !window.confirm('Bạn có thay đổi chưa lưu. Rời trang?')) e.preventDefault();
  };

  const content = {
    'ho-so': <Profile setDirty={setDirty} />,
    'diem-xanh': <Points />,
    'don-hang': <Orders />,
    'ban-lai-sach': <BuybackRequests />,
    'bai-dang': <MyPosts />,
    'yeu-thich': <Favorites />,
    'dia-chi': <Addresses />,
    'bao-mat': <Security />,
  }[current];

  if (!content) {
    navigate('/tai-khoan', { replace: true });
    return null;
  }

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><Link to="/tai-khoan">Tài khoản</Link><span>›</span>
        <span>{SECTIONS.find(([k]) => k === current)[1]}</span>
      </nav>
      <div className="account">
        <aside className="account__nav">
          <div className="account__me">
            <Avatar user={user} />
            <div style={{ minWidth: 0 }}>
              <strong>{user.displayName}</strong>
              <div className="small muted">@{user.username}</div>
            </div>
          </div>
          <nav aria-label="Menu tài khoản">
            {SECTIONS.map(([k, label]) => (
              <NavLink key={k} to={`/tai-khoan/${k}`} onClick={guard} className={k === current ? 'active' : ''}>
                {label}
                {k === 'diem-xanh' && <span className="points-pill">{pointsBalance(user)}</span>}
              </NavLink>
            ))}
          </nav>
          <Link className="small" to={`/u/${user.username}`}>Xem hồ sơ công khai</Link>
        </aside>
        <section className="account__content">{content}</section>
      </div>
    </div>
  );
}
