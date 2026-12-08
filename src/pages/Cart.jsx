import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookImage, ConditionBadge, ConfirmDialog, Icon, SoldBadge } from '../components/ui.jsx';
import { refreshBooks } from '../lib/books.js';
import { useCart } from '../lib/cart.jsx';
import { pointsBalance, useAuth } from '../lib/auth.jsx';
import { formatMoney, formatPoints } from '../lib/format.js';

// Giỏ hàng – docs/pa.md mục 1.
export default function Cart() {
  const {
    items,
    count,
    hasSold,
    selectedCount,
    selectedSubtotal,
    availableCount,
    allAvailableSelected,
    isSelected,
    toggleSelect,
    toggleSelectAll,
    remove,
    removeSold,
  } = useCart();
  const { user, requireLogin } = useAuth();
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    refreshBooks();
  }, []);

  if (count === 0) {
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="cart" /></div>
          <h1>Giỏ hàng của bạn đang trống</h1>
          <p className="muted">Có vẻ bạn chưa chọn cuốn sách nào. Cùng khám phá những câu chuyện mới tại Soil Sách nhé!</p>
          <Link className="btn btn--primary" to="/tat-ca-sach">Khám phá sách</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><span>Giỏ hàng</span>
      </nav>
      <h1>Giỏ hàng của bạn</h1>
      <p className="muted" style={{ margin: 0 }}>Kiểm tra lại những cuốn sách bạn đã chọn trước khi hoàn tất đơn hàng.</p>
      <p>Bạn đang có {count} cuốn sách trong giỏ hàng.</p>

      <div className="cart">
        <div>
          <div className="cart__toolbar">
            <label className="check">
              <input
                type="checkbox"
                checked={allAvailableSelected}
                disabled={!availableCount}
                onChange={toggleSelectAll}
              />
              <span>Chọn tất cả ({availableCount})</span>
            </label>
            {hasSold && (
              <button type="button" className="btn btn--small" onClick={removeSold}>
                Xóa các sách đã bán
              </button>
            )}
          </div>
          <ul className="cart__list">
            {items.map((b) => (
              <li key={b.sku} className={`cart-item${b.available ? '' : ' cart-item--sold'}`}>
                <input
                  type="checkbox"
                  className="cart-item__check"
                  checked={isSelected(b.sku)}
                  disabled={!b.available}
                  onChange={() => toggleSelect(b.sku)}
                  aria-label={`Chọn ${b.title}`}
                />
                <Link to={`/book/${b.slug}`} className="cart-item__img"><BookImage src={b.cover} title={b.title} /></Link>
                <div className="cart-item__info">
                  <Link to={`/book/${b.slug}`} className="cart-item__title">{b.title}</Link>
                  <p className="small muted" style={{ margin: '2px 0 8px' }}>{b.author} · {b.sku}</p>
                  <ConditionBadge condition={b.condition} />
                  {b.available ? (
                    <p className="stock" style={{ margin: '8px 0 0' }}>Còn 1 cuốn duy nhất</p>
                  ) : (
                    <p className="small" style={{ margin: '8px 0 0' }}><SoldBadge /> Rất tiếc, cuốn này vừa có người nhận mất rồi. Vui lòng xóa khỏi giỏ để tiếp tục.</p>
                  )}
                </div>
                <div className="cart-item__side">
                  <span className="price">{formatMoney(b.price)}</span>
                  {b.coverPrice > b.price && <span className="price-old">{formatMoney(b.coverPrice)}</span>}
                  <button className="link-btn small" onClick={() => setConfirming(b)}>Xóa</button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside className="cart__summary">
          <h2 style={{ fontSize: '1.3rem' }}>Tóm tắt đơn hàng</h2>
          <dl>
            <div><dt>Đã chọn</dt><dd>{selectedCount} cuốn</dd></div>
            <div><dt>Tạm tính</dt><dd>{formatMoney(selectedSubtotal)}</dd></div>
            <div><dt>Phí vận chuyển</dt><dd className="muted">Tính ở bước thanh toán</dd></div>
            <div className="total"><dt>Tổng tiền hàng</dt><dd>{formatMoney(selectedSubtotal)}</dd></div>
          </dl>
          {user ? (
            <p className="small muted">Bạn đang có <strong className="ok-text">{formatPoints(pointsBalance(user))} Điểm Xanh</strong>, dùng được ở bước Thanh toán.</p>
          ) : (
            <p className="small muted"><button className="link-btn" onClick={() => requireLogin()}>Đăng nhập để dùng Điểm Xanh</button></p>
          )}
          {selectedCount === 0 ? (
            <>
              <p className="field__error" role="alert" style={{ marginBottom: 10 }}>
                {!availableCount && hasSold
                  ? 'Giỏ hàng hiện chỉ còn sách đã bán. Vui lòng xóa sách đã bán trước khi tiếp tục.'
                  : 'Vui lòng chọn ít nhất 1 cuốn sách để thanh toán.'}
              </p>
              <button type="button" className="btn btn--primary btn--block" disabled>
                Tiến hành thanh toán (0)
              </button>
            </>
          ) : (
            <Link className="btn btn--primary btn--block" to="/thanh-toan">Tiến hành thanh toán ({selectedCount})</Link>
          )}
          <Link className="btn btn--block" to="/tat-ca-sach" style={{ marginTop: 10 }}>Tiếp tục mua sắm</Link>
        </aside>
      </div>

      {confirming && (
        <ConfirmDialog
          message="Bạn có chắc muốn xóa cuốn sách này khỏi giỏ hàng không?"
          cancelLabel="Giữ lại"
          confirmLabel="Xóa"
          onCancel={() => setConfirming(null)}
          onConfirm={() => { remove(confirming.sku); setConfirming(null); }}
        />
      )}
    </div>
  );
}
