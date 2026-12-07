import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookImage, ConditionBadge, Icon } from '../components/ui.jsx';
import { refreshBooks, useBooks } from '../lib/books.js';
import { useCart } from '../lib/cart.jsx';
import { resolveCheckoutBooks } from '../lib/cartRules.js';
import { SHIPPING_FEE } from '../lib/constants.js';
import { formatMoney, formatPoints } from '../lib/format.js';
import { PAYMENT_METHODS, createOrder, isValidPhone } from '../lib/orders.js';
import { POINT_VALUE, maxPointsFor, pointsBalance, useAuth } from '../lib/auth.jsx';

// Thanh toán – docs/pa.md mục 2.
export const STEPS = ['Giỏ hàng', 'Thông tin giao hàng', 'Thanh toán', 'Hoàn tất'];

export function Progress({ current }) {
  return (
    <ol className="progress" aria-label="Tiến trình đặt hàng">
      {STEPS.map((s, i) => (
        <li key={s} className={i < current ? 'done' : i === current ? 'current' : ''} aria-current={i === current ? 'step' : undefined}>
          <span className="progress__num">{i < current ? '✓' : i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}

const EMPTY = { name: '', phone: '', email: '', province: '', district: '', ward: '', address: '', note: '' };

// ponytail: ma trận QR 21×21 minh họa tất định theo phương thức và tổng tiền, không mã hóa chuẩn VietQR/EMV thật.
function qrDataPath(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0 || 0x9e3779b9;
  let d = '';
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      if ((x < 8 && y < 8) || (x >= 13 && y < 8) || (x < 8 && y >= 13)) continue;
      if (y === 6 && x >= 8 && x <= 12) {
        if (x % 2 === 0) d += `M${x} ${y}h1v1h-1z`;
        continue;
      }
      if (x === 6 && y >= 8 && y <= 12) {
        if (y % 2 === 0) d += `M${x} ${y}h1v1h-1z`;
        continue;
      }
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      if ((s >>> 0) % 2 === 0) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
}

function PaymentQrGraphic({ method, total }) {
  const label = method === 'vietqr' ? 'Mã QR VietQR' : 'Mã QR MoMo';
  return (
    <svg viewBox="0 0 21 21" shapeRendering="crispEdges" role="img" aria-label={`${label} cho số tiền ${formatMoney(total)}`}>
      <rect width="21" height="21" fill="#FFFFFF" />
      <path d={qrDataPath(`${method}:${total}`)} fill="#24231F" />
      {[[0, 0], [14, 0], [0, 14]].map(([fx, fy]) => (
        <g key={`${fx}-${fy}`}>
          <rect x={fx} y={fy} width="7" height="7" fill="#24231F" />
          <rect x={fx + 1} y={fy + 1} width="5" height="5" fill="#FFFFFF" />
          <rect x={fx + 2} y={fy + 2} width="3" height="3" fill="#24231F" />
        </g>
      ))}
    </svg>
  );
}

function Field({ label, required, error, children, id }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={id}>{label}{required && <span aria-hidden="true" className="req"> *</span>}</label>
      {children}
      {error && <p className="field__error" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

export default function Checkout() {
  const cart = useCart();
  const books = useBooks();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(EMPTY);
  const [payment, setPayment] = useState('cod');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, demoToolsEnabled, requireLogin, refresh } = useAuth();
  const [pointsInput, setPointsInput] = useState('');

  useEffect(() => {
    refreshBooks();
  }, []);

  // Đăng nhập (kể cả ngay tại bước này) thì điền sẵn các ô còn trống từ tài khoản và địa chỉ mặc định.
  useEffect(() => {
    if (!user) return;
    const addr = (user.addresses || []).find((a) => a.isDefault) || {};
    const fill = { name: addr.name || user.name, phone: addr.phone || user.phone, email: user.email, province: addr.province, district: addr.district, ward: addr.ward, address: addr.address };
    setForm((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v || fill[k] || ''])));
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const buyNowSku = (searchParams.get('sku') || '').trim();
  const { mode, targetBook, items, available } = resolveCheckoutBooks({
    books,
    cartItems: cart.items,
    selectedCartItems: cart.selectedItems,
    buyNowSku,
  });
  const subtotal = available.reduce((s, b) => s + b.price, 0);
  const balance = pointsBalance(user);
  const maxPoints = user ? maxPointsFor(user, subtotal) : 0;
  const pointsUsed = Math.min(maxPoints, Math.max(0, parseInt(pointsInput, 10) || 0));
  const total = subtotal + SHIPPING_FEE - pointsUsed * POINT_VALUE;

  if (!available.length) {
    let emptyMsg = 'Giỏ hàng của bạn đang trống.';
    let emptyTo = '/tat-ca-sach';
    let emptyLabel = 'Khám phá sách';
    if (mode === 'buy-now') {
      if (targetBook && !targetBook.available) {
        emptyMsg = 'Cuốn sách này vừa có người nhận mất rồi.';
        emptyTo = `/book/${targetBook.slug}`;
        emptyLabel = 'Quay lại trang sách';
      } else {
        emptyMsg = 'Không tìm thấy cuốn sách bạn chọn mua.';
      }
    } else if (items.length > 0 && cart.selectedCount === 0) {
      emptyMsg = !cart.availableCount && cart.hasSold
        ? 'Các cuốn bạn chọn đều đã có người nhận. Vui lòng quay lại giỏ hàng.'
        : 'Bạn chưa chọn cuốn sách nào trong giỏ hàng để thanh toán.';
      emptyTo = '/gio-hang';
      emptyLabel = 'Quay lại giỏ hàng';
    }
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="cart" /></div>
          <h1>Thanh toán</h1>
          <p className="muted">{emptyMsg}</p>
          <Link className="btn btn--primary" to={emptyTo}>{emptyLabel}</Link>
        </div>
      </div>
    );
  }

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    // Tỉnh/thành và địa chỉ dùng chung một thông báo lỗi.
    const errKey = k === 'province' ? 'address' : k;
    if (errors[errKey]) setErrors({ ...errors, [errKey]: undefined });
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Vui lòng nhập họ và tên.';
    if (!isValidPhone(form.phone)) e.phone = 'Số điện thoại chưa đúng định dạng.';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Email chưa đúng định dạng.';
    if (!form.province.trim() || !form.address.trim()) e.address = 'Vui lòng chọn tỉnh/thành phố và nhập địa chỉ cụ thể.';
    if (!agreed) e.agree = 'Vui lòng xác nhận đồng ý với Điều khoản và Điều kiện trước khi đặt hàng.';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (submitting) return;
    setSubmitError('');
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = ['name', 'phone', 'email', 'address', 'agree'].find((k) => e[k]);
      document.getElementById(first === 'address' ? (form.province.trim() ? 'address' : 'province') : first)?.focus();
      return;
    }
    const trimmed = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
    if (pointsUsed > maxPointsFor(user, subtotal)) return setSubmitError('Số Điểm Xanh sử dụng không hợp lệ.');

    setSubmitting(true);
    try {
      const order = await createOrder({
        skus: available.map((b) => b.sku),
        recipient: trimmed,
        payment,
        paymentConfirmed: payment === 'cod' ? true : (demoToolsEnabled && paymentConfirmed),
        pointsUsed,
        agreed,
      });
      cart.removeMany(available.map((b) => b.sku));
      navigate(`/dat-hang-thanh-cong?ma=${encodeURIComponent(order.code)}`, { replace: true });
      Promise.all([refreshBooks(), refresh()]).catch(() => {});
    } catch (err) {
      if (err?.status === 409) refreshBooks();
      if (err?.fieldErrors) setErrors((cur) => ({ ...cur, ...err.fieldErrors }));
      setSubmitError(err?.message || 'Không thể tạo đơn hàng. Vui lòng thử lại.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const input = (k, props = {}) => (
    <input id={k} className="input" value={form[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `${k}-err` : undefined} {...props} />
  );

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><Link to="/gio-hang">Giỏ hàng</Link><span>›</span><span>Thanh toán</span>
      </nav>
      <h1>Thanh toán</h1>
      <Progress current={payment && form.name && form.phone && form.address ? 2 : 1} />

      {submitError && (
        <div className="alert" role="alert">
          {submitError}{' '}
          <Link to={mode === 'buy-now' && targetBook ? `/book/${targetBook.slug}` : '/gio-hang'}>
            {mode === 'buy-now' && targetBook ? 'Quay lại trang sách' : 'Quay lại giỏ hàng'}
          </Link>
        </div>
      )}

      <form className="checkout" onSubmit={submit} noValidate>
        <div className="checkout__main">
          <section className="panel">
            <h2>Thông tin giao hàng</h2>
            <div className="form-grid">
              <Field id="name" label="Họ và tên người nhận" required error={errors.name}>{input('name', { placeholder: 'Nhập họ và tên người nhận', autoComplete: 'name' })}</Field>
              <Field id="phone" label="Số điện thoại" required error={errors.phone}>{input('phone', { placeholder: 'Nhập số điện thoại', type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}</Field>
              <Field id="email" label="Email (không bắt buộc)" error={errors.email}>{input('email', { placeholder: 'example@email.com', type: 'email', autoComplete: 'email' })}</Field>
              <Field id="province" label="Tỉnh/Thành phố" required>{input('province', { autoComplete: 'address-level1', 'aria-invalid': Boolean(errors.address && !form.province.trim()) })}</Field>
              <Field id="district" label="Quận/Huyện">{input('district', { autoComplete: 'address-level2' })}</Field>
              <Field id="ward" label="Phường/Xã">{input('ward', { autoComplete: 'address-level3' })}</Field>
              <div className="form-grid__full">
                <Field id="address" label="Địa chỉ cụ thể" required error={errors.address}>{input('address', { placeholder: 'Số nhà, tên đường, phường/xã...', autoComplete: 'street-address' })}</Field>
              </div>
              <div className="form-grid__full">
                <Field id="note" label="Ghi chú cho người giao hàng (không bắt buộc)">
                  <textarea id="note" className="input" rows={2} value={form.note} onChange={set('note')} placeholder="Ví dụ: Gọi trước khi giao hàng" />
                </Field>
              </div>
            </div>
          </section>

          <section className="panel">
            <h2>Phương thức giao hàng</h2>
            <div className="option option--selected">
              <div>
                <strong>Giao hàng tiêu chuẩn</strong>
                <p className="small muted" style={{ margin: 0 }}>
                  Sách được gửi đi trong 1–2 ngày làm việc (thời gian giao thực tế tùy khu vực).
                </p>
              </div>
              <strong>{formatMoney(SHIPPING_FEE)}</strong>
            </div>
          </section>

          <section className="panel">
            <h2>Phương thức thanh toán</h2>
            <div role="radiogroup" aria-label="Phương thức thanh toán" style={{ display: 'grid', gap: 10 }}>
              {PAYMENT_METHODS.map((m) => (
                <label key={m.value} className={`option${payment === m.value ? ' option--selected' : ''}`}>
                  <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <input type="radio" name="payment" value={m.value} checked={payment === m.value} onChange={() => { setPayment(m.value); setPaymentConfirmed(false); }} />
                    {m.label}
                  </span>
                </label>
              ))}
            </div>
            {payment !== 'cod' && (
              <div className="qr-demo">
                <div className="qr-demo__code"><PaymentQrGraphic method={payment} total={total} /></div>
                <div>
                  <p style={{ margin: '0 0 4px' }}><strong>{payment === 'vietqr' ? 'Quét mã VietQR để chuyển khoản' : 'Quét mã MoMo để thanh toán'}</strong></p>
                  <p className="small muted" style={{ margin: 0 }}>
                    Số tiền: <strong>{formatMoney(total)}</strong> · Nội dung: Thanh toán đơn hàng Soil Sách.
                  </p>
                  {demoToolsEnabled ? (
                    <label className="check" style={{ marginTop: 8 }}>
                      <input type="checkbox" checked={paymentConfirmed} onChange={(e) => setPaymentConfirmed(e.target.checked)} />
                      <span>Tôi đã chuyển khoản (xác nhận minh họa)</span>
                    </label>
                  ) : (
                    <p className="small muted" style={{ margin: '8px 0 0' }}>
                      Đơn hàng sẽ được xác nhận sau khi Soil Sách đối soát chuyển khoản.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {user ? (
            <section className="panel points-box">
              <h2 style={{ margin: 0 }}>Sử dụng Điểm Xanh</h2>
              <p style={{ margin: 0 }}>
                Bạn đang có <strong>{formatPoints(balance)} Điểm Xanh</strong>.{' '}
                <span className="muted small">100 Điểm Xanh = 1.000đ (1 điểm = {formatMoney(POINT_VALUE)}).</span>
              </p>
              <div className="points-row">
                <label htmlFor="points" className="small">Số điểm dùng</label>
                <input id="points" className="input" type="number" inputMode="numeric" min={0} max={maxPoints} step={1} value={pointsInput}
                  onChange={(e) => setPointsInput(e.target.value)} onBlur={() => setPointsInput(pointsUsed ? String(pointsUsed) : '')} disabled={!maxPoints} />
                <button type="button" className="btn btn--small" onClick={() => setPointsInput(String(maxPoints))} disabled={!maxPoints}>Sử dụng tối đa</button>
                {pointsUsed > 0 && (
                  <button type="button" className="btn btn--small" onClick={() => setPointsInput('')}>Đặt lại</button>
                )}
              </div>
              <input
                type="range"
                className="points-slider"
                min={0}
                max={maxPoints}
                step={1}
                value={pointsUsed}
                onChange={(e) => setPointsInput(e.target.value)}
                disabled={!maxPoints}
                aria-label="Chọn nhanh Điểm Xanh"
              />
              <p className="small muted" style={{ margin: 0 }}>
                Tối đa {formatPoints(maxPoints)} điểm cho đơn này (20% tiền sách, không tính phí vận chuyển).
                {pointsUsed > 0 && <> Giảm <strong className="ok-text">{formatMoney(pointsUsed * POINT_VALUE)}</strong> · còn lại {formatPoints(balance - pointsUsed)} điểm.</>}
              </p>
            </section>
          ) : (
            <section className="panel">
              <h2>Sử dụng Điểm Xanh</h2>
              <p className="small muted" style={{ margin: 0 }}>
                <button type="button" className="link-btn" onClick={() => requireLogin()}>Đăng nhập để dùng Điểm Xanh</button>. Bạn vẫn có thể đặt hàng với tư cách khách.
              </p>
            </section>
          )}
        </div>

        <aside className="cart__summary checkout__summary">
          <h2 style={{ fontSize: '1.3rem' }}>Tóm tắt đơn hàng</h2>
          <ul className="mini-list">
            {available.map((b) => (
              <li key={b.sku}>
                <div className="mini-list__img"><BookImage src={b.cover} title={b.title} /></div>
                <div style={{ minWidth: 0 }}>
                  <div className="mini-list__title">{b.title}</div>
                  <div className="small muted">{b.sku}</div>
                  <ConditionBadge condition={b.condition} />
                </div>
                <span className="price">{formatMoney(b.price)}</span>
              </li>
            ))}
          </ul>
          <dl>
            <div><dt>Tạm tính</dt><dd>{formatMoney(subtotal)}</dd></div>
            <div><dt>Phí vận chuyển</dt><dd>{formatMoney(SHIPPING_FEE)}</dd></div>
            {pointsUsed > 0 && <div><dt>Điểm Xanh sử dụng</dt><dd>-{formatMoney(pointsUsed * POINT_VALUE)}</dd></div>}
            <div className="total"><dt>Tổng thanh toán</dt><dd>{formatMoney(total)}</dd></div>
          </dl>

          <label className={`check agree${errors.agree ? ' agree--error' : ''}`}>
            <input id="agree" type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setErrors({ ...errors, agree: undefined }); }} />
            <span>Tôi đã đọc và đồng ý với <Link to="/dieu-khoan" target="_blank">Điều khoản và Điều kiện</Link> của Soil Sách.</span>
          </label>
          {errors.agree && <p className="field__error" role="alert">{errors.agree}</p>}

          <button type="submit" className="btn btn--primary btn--block" style={{ marginTop: 12 }} disabled={submitting}>
            {submitting ? 'Đang đặt hàng...' : 'Đặt hàng'}
          </button>
          {mode === 'buy-now' && targetBook ? (
            <Link className="btn btn--block" to={`/book/${targetBook.slug}`} style={{ marginTop: 10 }}>Quay lại trang sách</Link>
          ) : (
            <Link className="btn btn--block" to="/gio-hang" style={{ marginTop: 10 }}>Quay lại giỏ hàng</Link>
          )}
        </aside>
      </form>
    </div>
  );
}
