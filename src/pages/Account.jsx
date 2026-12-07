import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import BookCard from '../components/BookCard.jsx';
import { Avatar, ConfirmDialog, Icon } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { POINT_VALUE, POINTS_MAX_RATIO, pointsBalance, useAuth } from '../lib/auth.jsx';
import { bookBySku, useBooks } from '../lib/books.js';
import { useCart } from '../lib/cart.jsx';
import { CATEGORIES } from '../lib/constants.js';
import { formatDate, formatMoney, formatPoints } from '../lib/format.js';
import { fetchMyOrders, isValidPhone, orderStatusLabel } from '../lib/orders.js';
import { usePollSync } from '../lib/sync.js';
import { BuybackRequests } from './SellBack.jsx';
import { HiddenNotice, PostComposer, PostStatusBadge, TypeTag } from '../components/Community.jsx';
import { deletePost, postsByAuthor, refreshCommunity, useCommunity } from '../lib/community.js';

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
  const { user, updateProfile } = useAuth();
  const pick = (u) => ({
    displayName: u.displayName || '',
    username: u.username || '',
    bio: u.bio || '',
    favCategories: u.favCategories || [],
    name: u.name || '',
    phone: u.phone || '',
    publicShelf: Boolean(u.publicShelf),
    avatar: u.avatar || '',
  });
  const [form, setForm] = useState(() => pick(user));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(pick(user));

  useEffect(() => {
    setForm(pick(user));
  }, [user.id]);

  useEffect(() => {
    setDirty(dirty);
  }, [dirty, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));
    setSaved(false);
  };

  const onAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrors((x) => ({ ...x, avatar: undefined }));
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setErrors((x) => ({ ...x, avatar: 'Ảnh đại diện chỉ hỗ trợ định dạng JPG hoặc PNG.' }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrors((x) => ({ ...x, avatar: 'Ảnh đại diện tối đa 2MB.' }));
      return;
    }
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('scope', 'avatars');
      fd.append('file', file);
      const res = await api('/api/uploads', { method: 'POST', body: fd });
      const updated = await updateProfile({ avatar: res.url });
      setForm((f) => ({ ...f, avatar: updated?.avatar ?? res.url }));
      setSaved(true);
    } catch (err) {
      setErrors((x) => ({ ...x, avatar: err?.message || 'Không thể tải ảnh đại diện lên.' }));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const err = {};
    const dn = form.displayName.trim();
    const un = form.username.trim().toLowerCase();
    if (dn.length < 2 || dn.length > 40) err.displayName = 'Tên hiển thị cần từ 2 đến 40 ký tự.';
    if (!/^[a-z0-9._-]{3,30}$/.test(un)) err.username = 'Tên đăng nhập gồm chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang; từ 3 đến 30 ký tự.';
    if (form.bio.length > 150) err.bio = 'Giới thiệu tối đa 150 ký tự.';
    if (!form.name.trim()) err.name = 'Vui lòng nhập họ và tên.';
    if (form.phone.trim() && !isValidPhone(form.phone)) err.phone = 'Số điện thoại chưa đúng định dạng.';
    setErrors(err);
    if (Object.keys(err).length) return;

    setSaving(true);
    try {
      const updated = await updateProfile({
        displayName: dn,
        username: un,
        bio: form.bio,
        favCategories: form.favCategories,
        name: form.name.trim(),
        phone: form.phone.trim(),
        publicShelf: form.publicShelf,
        avatar: form.avatar,
      });
      if (updated) setForm(pick(updated));
      setSaved(true);
    } catch (apiErr) {
      setErrors(apiErr?.fieldErrors || { form: apiErr?.message || 'Không thể lưu thay đổi.' });
    } finally {
      setSaving(false);
    }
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
          <label className="btn btn--small" style={{ cursor: uploadingAvatar ? 'wait' : 'pointer' }}>
            {uploadingAvatar ? 'Đang tải ảnh...' : 'Chọn ảnh đại diện'}
            <input type="file" accept="image/jpeg,image/png" onChange={onAvatar} disabled={uploadingAvatar} hidden />
          </label>
          {form.avatar && <button type="button" className="link-btn small" style={{ marginLeft: 12 }} onClick={() => set('avatar', '')}>Xóa ảnh</button>}
          <p className="small muted" style={{ margin: '6px 0 0' }}>Để trống thì dùng chữ cái đầu.</p>
          {errors.avatar && <p className="field__error" role="alert">{errors.avatar}</p>}
        </div>
      </div>
      <div className="form-grid form-grid--2">
        {field('displayName', 'Tên hiển thị *', { maxLength: 40 })}
        {field('username', 'Tên đăng nhập *', { maxLength: 30, onChange: (e) => set('username', e.target.value.toLowerCase()) }, `Hồ sơ công khai: /u/${form.username || '...'}`)}
      </div>
      <div className={`field${errors.bio ? ' field--error' : ''}`} style={{ marginTop: 14 }}>
        <label htmlFor="p-bio">Giới thiệu</label>
        <textarea id="p-bio" className="input" rows={2} maxLength={150} value={form.bio} onChange={(e) => set('bio', e.target.value)} />
        <p className="small muted" style={{ margin: '4px 0 0', textAlign: 'right' }}>{form.bio.length}/150</p>
      </div>
      <fieldset className="filter-group filter-group--plain">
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
        <div className="field">
          <label htmlFor="p-email">Email</label>
          <input id="p-email" className="input" type="email" value={user.email} readOnly disabled />
          <p className="small muted" style={{ margin: '4px 0 0' }}>Email liên kết từ Google, không thể thay đổi.</p>
        </div>
        {field('phone', 'Số điện thoại', { type: 'tel', autoComplete: 'tel' }, 'Dùng để tra cứu đơn và liên hệ.')}
      </div>
      <label className="check" style={{ marginTop: 14 }}>
        <input type="checkbox" checked={form.publicShelf} onChange={(e) => set('publicShelf', e.target.checked)} />
        Cho phép xem kệ sách công khai
      </label>

      {errors.form && <p className="field__error" role="alert" style={{ marginTop: 12 }}>{errors.form}</p>}

      <div className="cta-row" style={{ alignItems: 'center' }}>
        <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</button>
        <button type="button" className="btn" onClick={() => { setForm(pick(user)); setErrors({}); }} disabled={!dirty || saving}>Hủy</button>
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
          <div className="points-hero__num">{formatPoints(balance)}</div>
          <div className="muted">Điểm Xanh · tương đương {formatMoney(balance * POINT_VALUE)}</div>
        </div>
        <Link to="/tat-ca-sach" className="btn btn--primary">Mua sách</Link>
      </div>
      <p className="small muted">
        100 Điểm Xanh = 1.000đ (1 điểm = 10đ). Điểm Xanh dùng tối đa {POINTS_MAX_RATIO * 100}% giá trị sách mỗi đơn, không đổi thành tiền mặt.
      </p>
      <h3 style={{ marginTop: 24 }}>Lịch sử</h3>
      {user.points.length === 0 ? (
        <p className="muted">{EMPTY_TEXT}</p>
      ) : (
        <div className="table-wrap">
          <table className="spec-table data-table">
            <thead><tr><th>Ngày</th><th>Nội dung</th><th>Điểm</th><th>Hạn dùng</th></tr></thead>
            <tbody>
              {(user.points || []).map((p, i) => (
                <tr key={p.id || i}>
                  <td>{formatDate(p.date)}</td>
                  <td>{p.text}</td>
                  <td className={p.delta > 0 ? 'ok-text' : ''} style={{ fontWeight: 700 }}>
                    {p.delta > 0 ? `+${formatPoints(p.delta)}` : `−${formatPoints(-p.delta)}`}
                  </td>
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
function Orders({ syncTick = 0 }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchMyOrders()
      .then((list) => { if (active) setOrders(list); })
      .catch((err) => { if (active) setError(err?.message || 'Không thể tải danh sách đơn hàng.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, syncTick]);

  return (
    <>
      <h2>Đơn hàng của tôi</h2>
      {loading ? (
        <p className="muted">Đang tải danh sách đơn hàng...</p>
      ) : error ? (
        <p className="field__error" role="alert">{error}</p>
      ) : orders.length === 0 ? (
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
                <div className="small ok-text">{orderStatusLabel(o)}</div>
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
  useBooks();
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
  const { user, saveAddresses } = useAuth();
  const list = user.addresses || [];
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const commit = async (next) => {
    setSaving(true);
    try {
      await saveAddresses(next);
      return true;
    } catch (err) {
      setErrors({ form: err?.message || 'Không thể lưu địa chỉ.' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = 'Vui lòng nhập họ và tên.';
    if (!isValidPhone(form.phone)) err.phone = 'Số điện thoại chưa đúng định dạng.';
    if (!form.province.trim() || !form.address.trim()) err.address = 'Vui lòng chọn tỉnh/thành phố và nhập địa chỉ cụ thể.';
    setErrors(err);
    if (Object.keys(err).length) return;
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    const next = clean.id ? list.map((a) => (a.id === clean.id ? clean : a)) : [...list, { ...clean, id: `a-${Date.now()}`, isDefault: list.length === 0 }];
    if (await commit(next)) setForm(null);
  };

  const setDefault = (id) => commit(list.map((a) => ({ ...a, isDefault: a.id === id })));
  const remove = (id) => {
    const rest = list.filter((a) => a.id !== id);
    if (rest.length && !rest.some((a) => a.isDefault)) rest[0] = { ...rest[0], isDefault: true };
    commit(rest);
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
          {errors.form && <p className="field__error" role="alert" style={{ marginTop: 10 }}>{errors.form}</p>}
          <div className="cta-row" style={{ marginBottom: 0 }}>
            <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu địa chỉ'}</button>
            <button type="button" className="btn" onClick={() => setForm(null)} disabled={saving}>Hủy</button>
          </div>
        </form>
      ) : (
        list.length < 3 && <button className="btn" style={{ marginTop: 16 }} onClick={() => { setForm({ ...EMPTY_ADDR, name: user.name, phone: user.phone }); setErrors({}); }}>+ Thêm địa chỉ</button>
      )}
    </>
  );
}

// Bảo mật: trạng thái tài khoản Google liên kết & đăng xuất
function Security() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isDemo = user.id === 'demo-minhanh';

  return (
    <>
      <h2>Bảo mật</h2>
      <div className="panel" style={{ maxWidth: 520, marginBottom: 16 }}>
        <h3>Tài khoản Google đã liên kết {isDemo && <span className="demo-tag">Demo</span>}</h3>
        <p className="small" style={{ margin: '8px 0 4px' }}>
          Email: <strong>{user.email}</strong>
        </p>
        <p className="small muted" style={{ margin: 0 }}>
          {isDemo
            ? 'Bạn đang dùng tài khoản Demo cục bộ. Khi dùng chính thức, hệ thống chỉ xác thực qua Google OAuth 2.0.'
            : 'Tài khoản xác thực trực tiếp qua Google OAuth 2.0 và không sử dụng mật khẩu riêng trên Soil Sách.'}
        </p>
      </div>
      <button className="btn" onClick={async () => { await logout(); navigate('/'); }}>Đăng xuất</button>
    </>
  );
}

// Bài đăng của tôi – danh sách bài, có nút sửa và xóa (mục 4.4).
function MyPosts() {
  const { user } = useAuth();
  const { posts, loaded, loading } = useCommunity();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    refreshCommunity();
  }, [user.id]);
  usePollSync(['community'], refreshCommunity);

  const mine = postsByAuthor(posts, user.id);
  return (
    <>
      <div className="section-head" style={{ marginBottom: 12 }}>
        <h2>Bài đăng của tôi</h2>
        <Link className="btn btn--small" to="/cong-dong">Xem cộng đồng</Link>
      </div>
      {msg && <p className="ok-text small" role="status">{msg}</p>}
      {errMsg && <p className="field__error" role="alert">{errMsg}</p>}
      {!loaded && loading ? (
        <p className="muted">Đang tải bài đăng...</p>
      ) : mine.length === 0 ? (
        <p className="muted">{EMPTY_TEXT}</p>
      ) : (
        <ul className="my-posts">
          {mine.map((p) => (
            <li key={p.id} className="panel">
              <div className="my-posts__meta small muted">
                <TypeTag type={p.type} />
                <PostStatusBadge status={p.status} />
                Đăng ngày {formatDate(p.createdAt)} · {p.likesCount ?? 0} lượt thích · {p.commentsCount ?? 0} bình luận
              </div>
              <HiddenNotice status={p.status} />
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
      {editing && <PostComposer post={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setErrMsg(''); setMsg('Đã lưu thay đổi. Bài viết đang chờ Soil Sách duyệt lại.'); }} />}
      {removing && (
        <ConfirmDialog
          title="Xóa bài đăng?" message="Bài đăng và toàn bộ bình luận sẽ bị xóa, không khôi phục được."
          confirmLabel="Xóa bài" cancelLabel="Giữ lại" onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            try {
              await deletePost(removing.id);
              setRemoving(null);
              setErrMsg('');
              setMsg('Đã xóa bài đăng.');
            } catch (err) {
              setRemoving(null);
              setErrMsg(err?.message || 'Không thể xóa bài đăng.');
            }
          }}
        />
      )}
    </>
  );
}

export default function Account() {
  const { section } = useParams();
  const { user, authReady, requireLogin, refresh } = useAuth();
  const navigate = useNavigate();
  const [dirty, setDirty] = useState(false);
  const [syncTick, setSyncTick] = useState(0);

  const onSync = useCallback(() => {
    setSyncTick((t) => t + 1);
    refresh();
  }, [refresh]);
  usePollSync(['orders', 'buybacks', 'reviews', 'community'], onSync);

  // Chưa đăng nhập: mở modal đăng nhập sau khi đã kiểm tra phiên xong.
  useEffect(() => {
    if (authReady && !user) requireLogin();
  }, [authReady, user, requireLogin]);

  // Cảnh báo khi rời trang với hồ sơ chưa lưu.
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  if (!authReady) {
    return (
      <div className="container">
        <div className="empty">
          <p className="muted">Đang tải thông tin tài khoản...</p>
        </div>
      </div>
    );
  }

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
    'don-hang': <Orders syncTick={syncTick} />,
    'ban-lai-sach': <BuybackRequests syncTick={syncTick} />,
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
                {k === 'diem-xanh' && <span className="points-pill">{formatPoints(pointsBalance(user))}</span>}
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
