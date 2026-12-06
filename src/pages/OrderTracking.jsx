import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DemoTag, Icon } from '../components/ui.jsx';
import { formatDate } from '../lib/format.js';
import { ORDER_STEPS, advanceOrder, getOrder, normalizePhone, paymentLabel } from '../lib/orders.js';
import { OrderItems, fullAddress } from './OrderSuccess.jsx';
import { useAuth } from '../lib/auth.jsx';

// Che bớt địa chỉ: chỉ hiện tỉnh/quận, phần số nhà thay bằng ***.
const maskedAddress = (r) => ['***', r.ward, r.district, r.province].filter(Boolean).join(', ');

// Theo dõi đơn hàng – docs/pa.md mục 4. Tra cứu bằng mã đơn + số điện thoại.
export default function OrderTracking() {
  const [params] = useSearchParams();
  const [code, setCode] = useState(params.get('ma') || '');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const { user } = useAuth();
  // Thành viên xem đơn của mình qua tài khoản, không cần nhập số điện thoại.
  const [order, setOrder] = useState(() => {
    const o = params.get('ma') ? getOrder(params.get('ma')) : null;
    return o && user && o.userId === user.id ? o : null;
  });

  const lookup = (e) => {
    e.preventDefault();
    const err = {};
    if (!code.trim()) err.code = 'Vui lòng nhập mã đơn hàng.';
    if (!phone.trim()) err.phone = 'Vui lòng nhập số điện thoại đặt hàng.';
    setErrors(err);
    setOrder(null);
    if (Object.keys(err).length) return;
    const found = getOrder(code);
    if (!found) return setErrors({ form: 'Không tìm thấy đơn hàng. Vui lòng kiểm tra lại thông tin.' });
    if (found.recipient.phone !== normalizePhone(phone)) return setErrors({ form: 'Số điện thoại chưa khớp với đơn hàng.' });
    setOrder(found);
  };

  const advance = () => setOrder({ ...advanceOrder(order.code) });

  return (
    <div className="container" style={{ maxWidth: 900 }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><span>Theo dõi đơn hàng</span>
      </nav>
      <h1>Theo dõi đơn hàng</h1>
      <p className="muted">Nhập mã đơn hàng để cập nhật hành trình của những cuốn sách bạn đã chọn.</p>

      <form className="panel track-form" onSubmit={lookup} noValidate>
        <div className="field">
          <label htmlFor="code">Mã đơn hàng</label>
          <input id="code" className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ví dụ: SS-20261205-001" aria-invalid={Boolean(errors.code)} />
          {errors.code && <p className="field__error" role="alert">{errors.code}</p>}
        </div>
        <div className="field">
          <label htmlFor="track-phone">Số điện thoại đặt hàng</label>
          <input id="track-phone" className="input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Nhập số điện thoại" aria-invalid={Boolean(errors.phone)} />
          {errors.phone && <p className="field__error" role="alert">{errors.phone}</p>}
        </div>
        <button className="btn btn--primary" type="submit">Tra cứu đơn hàng</button>
        {errors.form && <p className="field__error" role="alert" style={{ flexBasis: '100%' }}>{errors.form}</p>}
      </form>

      {order && (
        <>
          <section className="panel">
            <div className="section-head" style={{ marginBottom: 8 }}>
              <h2>Đơn {order.code}</h2>
              <span className="small muted">Đặt ngày {formatDate(order.createdAt, true)}</span>
            </div>

            {!order.paymentConfirmed && (
              <div className="alert alert--info">Đang chờ thanh toán: Soil Sách sẽ xác nhận đơn khi nhận được thanh toán qua {paymentLabel(order.payment)}.</div>
            )}

            <ol className="timeline" aria-label="Tiến trình đơn hàng">
              {ORDER_STEPS.map((s, i) => {
                const state = i < order.status ? 'done' : i === order.status ? 'current' : '';
                return (
                  <li key={s.name} className={state} aria-current={state === 'current' ? 'step' : undefined}>
                    <span className="timeline__dot">{i <= order.status ? <Icon name="check" /> : i + 1}</span>
                    <div>
                      <strong>{s.name}</strong>
                      <p className="small muted" style={{ margin: 0 }}>{s.note}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="demo-box">
              <p className="small" style={{ margin: 0 }}>
                <DemoTag /> Tiến trình demo: bản demo không kết nối đơn vị vận chuyển thật. Nút bên cạnh mô phỏng việc Soil Sách cập nhật trạng thái.
              </p>
              <button className="btn btn--small" onClick={advance} disabled={order.paymentConfirmed && order.status === ORDER_STEPS.length - 1}>
                {order.paymentConfirmed ? 'Chuyển sang bước tiếp theo' : 'Xác nhận đã thanh toán'}
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>Thông tin đơn hàng</h2>
            <dl className="kv">
              <div><dt>Người nhận</dt><dd>{order.recipient.name}</dd></div>
              <div><dt>Địa chỉ nhận hàng</dt><dd title={fullAddress(order.recipient)}>{maskedAddress(order.recipient)}</dd></div>
              <div><dt>Phương thức thanh toán</dt><dd>{paymentLabel(order.payment)} <DemoTag /></dd></div>
              <div><dt>Cập nhật gần nhất</dt><dd>{formatDate(order.updatedAt, true)}</dd></div>
              {order.recipient.note && <div><dt>Ghi chú giao hàng</dt><dd>{order.recipient.note}</dd></div>}
            </dl>
            <OrderItems order={order} />
          </section>
        </>
      )}

      <div className="cta-row">
        <Link className="btn btn--primary" to="/tat-ca-sach">Tiếp tục mua sắm</Link>
        <Link className="btn" to="/lien-he">Liên hệ Soil Sách</Link>
      </div>
    </div>
  );
}
