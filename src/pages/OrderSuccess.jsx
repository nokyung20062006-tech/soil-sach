import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookImage, ConditionBadge, DemoTag, Icon } from '../components/ui.jsx';
import { formatMoney } from '../lib/format.js';
import { fetchOrder, orderStatusLabel, paymentLabel } from '../lib/orders.js';
import { Progress } from './Checkout.jsx';
import { POINT_VALUE, useAuth } from '../lib/auth.jsx';

export const fullAddress = (r) => [r.address, r.ward, r.district, r.province].filter(Boolean).join(', ');

// Đặt hàng thành công – docs/pa.md mục 3. Chỉ đọc đơn đã lưu, tải lại trang không tạo đơn mới.
export default function OrderSuccess() {
  const [params] = useSearchParams();
  const code = (params.get('ma') || '').trim().toUpperCase();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(code));
  const [copied, setCopied] = useState(false);
  const { user, requireLogin } = useAuth();

  useEffect(() => {
    if (!code) {
      setOrder(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchOrder(code)
      .then((o) => { if (active) setOrder(o); })
      .catch(() => { if (active) setOrder(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [code]);

  if (loading) {
    return (
      <div className="container">
        <div className="empty">
          <p className="muted">Đang tải thông tin đơn hàng...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="cart" /></div>
          <h1>Không tìm thấy đơn hàng</h1>
          <p className="muted">Đơn hàng chưa được tạo. Vui lòng quay lại bước Thanh toán và thử lại.</p>
          <Link className="btn btn--primary" to="/thanh-toan">Quay lại Thanh toán</Link>
        </div>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const r = order.recipient;
  return (
    <div className="container" style={{ maxWidth: 820 }}>
      <Progress current={4} />
      <div className="success-head">
        <span className="success-head__icon"><Icon name="check" /></span>
        <h1>Đặt hàng thành công!</h1>
        <p>Cảm ơn bạn đã chọn Soil Sách. Những cuốn sách bạn yêu thích đang chuẩn bị cho hành trình đến với bạn.</p>
        <p className="small muted">Thông tin đơn hàng đã được ghi nhận.</p>
        {r.email && <p className="small muted">Đã gửi xác nhận đơn tới {r.email}. <DemoTag /></p>}
      </div>

      <div className="code-box">
        <div>
          <div className="small muted">Mã đơn hàng</div>
          <div className="code-box__code">{order.code}</div>
        </div>
        <button className="btn btn--small" onClick={copy}>{copied ? 'Đã sao chép' : 'Sao chép mã đơn'}</button>
        <p className="small muted" style={{ margin: 0, flexBasis: '100%' }}>Hãy lưu lại mã đơn để tiện tra cứu trạng thái giao hàng.</p>
      </div>

      <section className="panel">
        <h2>Tóm tắt đơn hàng</h2>
        <dl className="kv">
          <div><dt>Người nhận</dt><dd>{r.name}</dd></div>
          <div><dt>Số điện thoại</dt><dd>{r.phone}</dd></div>
          <div><dt>Địa chỉ giao hàng</dt><dd>{fullAddress(r)}</dd></div>
          <div><dt>Phương thức thanh toán</dt><dd>{paymentLabel(order.payment)} <DemoTag /></dd></div>
          <div><dt>Trạng thái đơn hàng</dt><dd><strong className="ok-text">{orderStatusLabel(order)}</strong></dd></div>
        </dl>
        <OrderItems order={order} />
      </section>

      <p>Đơn hàng của bạn đang được Soil Sách tiếp nhận. Bạn có thể theo dõi tiến trình xử lý và giao hàng tại mục Theo dõi đơn hàng.</p>
      {!user && <p className="small muted"><button className="link-btn" onClick={() => requireLogin(null, 'signup')}>Tạo tài khoản để lưu đơn và tích Điểm Xanh</button></p>}

      <div className="cta-row">
        <Link className="btn btn--primary" to={`/theo-doi-don-hang?ma=${order.code}`}>Theo dõi đơn hàng</Link>
        <Link className="btn" to="/tat-ca-sach">Tiếp tục khám phá sách</Link>
        <Link className="btn" to="/lien-he">Liên hệ hỗ trợ</Link>
      </div>
    </div>
  );
}

// Danh sách sách + bảng tiền, dùng chung cho trang thành công và theo dõi đơn.
export function OrderItems({ order }) {
  return (
    <>
      <ul className="mini-list" style={{ marginTop: 16 }}>
        {order.items.map((b) => (
          <li key={b.sku}>
            <div className="mini-list__img"><BookImage src={b.cover} title={b.title} /></div>
            <div style={{ minWidth: 0 }}>
              <Link to={`/book/${b.slug}`} className="mini-list__title">{b.title}</Link>
              <div className="small muted">{b.sku}</div>
              <ConditionBadge condition={b.condition} />
            </div>
            <span className="price">{formatMoney(b.price)}</span>
          </li>
        ))}
      </ul>
      <dl className="totals">
        <div><dt>Tạm tính</dt><dd>{formatMoney(order.subtotal)}</dd></div>
        <div><dt>Phí vận chuyển</dt><dd>{formatMoney(order.shippingFee)}</dd></div>
        <div><dt>Điểm Xanh đã sử dụng</dt><dd>{order.pointsUsed ? `-${formatMoney(order.pointsDiscount ?? order.pointsUsed * POINT_VALUE)}` : '0 điểm'}</dd></div>
        <div className="total"><dt>Tổng thanh toán</dt><dd>{formatMoney(order.total)}</dd></div>
      </dl>
    </>
  );
}
