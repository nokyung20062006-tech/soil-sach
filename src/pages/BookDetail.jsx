import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import BookCard from '../components/BookCard.jsx';
import ComingSoon from './ComingSoon.jsx';
import { BookImage, ConditionBadge, SoldBadge, Value } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { bookBySlug, relatedBooks, useBooks } from '../lib/books.js';
import { SHIPPING_FEE, categoryByName } from '../lib/constants.js';
import { useCart } from '../lib/cart.jsx';
import { useAuth } from '../lib/auth.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import { discountPercent, formatMoney, isTbd } from '../lib/format.js';
import { usePollSync } from '../lib/sync.js';

// Trang chi tiết sách – docs/product.md mục 6.
const GALLERY_LABELS = ['Ảnh bìa trước', 'Ảnh vết hư / ruột', 'Ảnh bìa sau'];
const CHECKLIST = [
  ['yellowing', 'Ố vàng', 'Không'],
  ['markings', 'Ghi chú, gạch chân', 'Không'],
  ['coverTear', 'Rách bìa', 'Không'],
  ['clearPrint', 'Chữ in rõ ràng, không mất chữ', 'Có'],
  ['missingPages', 'Mất trang', 'Không'],
];

export default function BookDetail() {
  useBooks();
  const { slug } = useParams();
  const [liveDetail, setLiveDetail] = useState(null);
  const cart = useCart();
  const { user, requireLogin, toggleFavorite } = useAuth();
  const [reviewing, setReviewing] = useState(false);
  const [reviewSent, setReviewSent] = useState(false);
  const [helpfulBusyId, setHelpfulBusyId] = useState('');
  const [helpfulErrors, setHelpfulErrors] = useState({});
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
    setToast(null);
    setReviewing(false);
    setReviewSent(false);
    setHelpfulBusyId('');
    setHelpfulErrors({});
    setLiveDetail(null);
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    api(`/api/books/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (!cancelled && data?.book) setLiveDetail({ slug, ...data });
      })
      .catch((err) => {
        if (!cancelled) setLiveDetail({ slug, ...(err?.status === 404 ? { notFound: true } : { failed: true }) });
      });
    return () => { cancelled = true; };
  }, [slug, user?.id]);

  const reloadBook = useCallback(() => {
    api(`/api/books/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (data?.book) setLiveDetail({ slug, ...data });
      })
      .catch((err) => {
        if (err?.status === 404) setLiveDetail({ slug, notFound: true });
      });
  }, [slug]);
  usePollSync(['books', 'reviews'], reloadBook);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const matchedLive = liveDetail?.slug === slug ? liveDetail : null;
  const book = matchedLive?.notFound ? null : (matchedLive?.book || bookBySlug(slug));

  if (!book && !matchedLive) return <p className="container small" style={{ padding: '48px 0' }}>Đang tải sách…</p>;
  if (!book) return <ComingSoon title="Không tìm thấy sách" />;

  const reviews = matchedLive?.reviews || [];
  const sold = !book.available;
  const isFav = Boolean(user?.favorites.includes(book.sku));
  const mainCat = categoryByName(book.categories[0]);
  const slots = book.photos.length ? book.photos : GALLERY_LABELS.map((label, i) => ({ label, src: i === 0 ? book.cover : null }));
  const activeSlot = slots[active] || slots[0];
  const hasRealPhotos = book.photos.length > 0 || Boolean(book.cover);

  const addToCart = () => {
    const r = cart.add(book);
    setToast(r === 'exists' ? 'Cuốn này đã có trong giỏ của bạn rồi nhé.' : 'Đã thêm sách vào giỏ hàng của bạn!');
  };
  const buyNow = () => {
    if (!book.available) return;
    navigate(`/thanh-toan?sku=${encodeURIComponent(book.sku)}`);
  };

  const voteHelpful = async (r) => {
    if (!user) {
      requireLogin();
      return;
    }
    if (helpfulBusyId === r.id || r.helpfulByMe || user.id === r.userId) return;
    setHelpfulBusyId(r.id);
    setHelpfulErrors((cur) => ({ ...cur, [r.id]: '' }));
    try {
      const res = await api(`/api/reviews/${encodeURIComponent(r.id)}/helpful`, { method: 'POST' });
      setLiveDetail((prev) =>
        prev?.slug === slug
          ? {
              ...prev,
              reviews: (prev.reviews || []).map((x) =>
                x.id === r.id
                  ? {
                      ...x,
                      helpfulByMe: Boolean(res?.helpful ?? true),
                      helpfulCount: Number(res?.helpfulCount ?? (x.helpfulCount || 0) + 1),
                    }
                  : x
              ),
            }
          : prev
      );
      reloadBook();
    } catch (err) {
      setHelpfulErrors((cur) => ({ ...cur, [r.id]: err?.message || 'Không thể đánh dấu hữu ích.' }));
    } finally {
      setHelpfulBusyId('');
    }
  };

  const details = [
    ['Tên sách', book.title],
    ['Tác giả', book.author],
    book.translator && ['Dịch giả', book.translator],
    ['Nhà xuất bản', book.publisher],
    ['Năm xuất bản', book.year],
    ['Số trang', book.pages],
    ['Kích thước', book.size],
    ['Loại bìa', book.binding],
    ['Ngôn ngữ', book.language],
    book.isbn && ['ISBN', book.isbn],
    book.originalTitle && book.originalTitle !== book.title && ['Tên gốc', book.originalTitle],
    ['Mã sách', book.sku],
  ].filter(Boolean);

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link>
        {mainCat && <><span>›</span><Link to={`/${mainCat.slug}`}>{mainCat.name}</Link></>}
        <span>›</span><span>{book.title}</span>
      </nav>

      <div className="pdp">
        <div className="pdp__gallery">
          <div className="pdp__main">
            {book.photos.length
              ? <BookImage src={activeSlot} title={book.title} />
              : <BookImage src={activeSlot.src} title={book.title} label={activeSlot.label} />}
            {sold && <SoldBadge className="pdp__sold" />}
          </div>
          <div className="pdp__thumbs">
            {slots.map((s, i) => (
              <button key={i} className={`pdp__thumb${i === active ? ' active' : ''}`} onClick={() => setActive(i)} aria-label={`Xem ảnh ${i + 1}`}>
                {book.photos.length ? <BookImage src={s} title={book.title} /> : <BookImage src={s.src} title="" label={s.label} />}
              </button>
            ))}
          </div>
        </div>

        <div className="pdp__info">
          <h1 style={{ marginBottom: 4 }}>{book.title}</h1>
          <p style={{ margin: 0 }}>
            <Link to={`/tim-kiem?tu-khoa=${encodeURIComponent(book.author)}`}>{book.author}</Link>
          </p>
          <p className="small muted">
            {book.categories.join(', ')} · <Value v={book.publisher} /> · <Value v={book.year} />
          </p>

          <div className="cond-box">
            <ConditionBadge condition={book.condition} />
            <ul className="cond-list">
              {CHECKLIST.map(([key, label, fallback]) => {
                const rawVal = book.checklist?.[key];
                return <li key={key}><span>{label}</span><strong>{!rawVal || isTbd(rawVal) ? fallback : rawVal}</strong></li>;
              })}
            </ul>
            <p className="small" style={{ margin: 0 }}><strong>Ghi chú của người bán:</strong> {!book.sellerNote || isTbd(book.sellerNote) ? 'Không' : book.sellerNote}</p>
          </div>

          <div className="pdp__price">
            <span className="price" style={{ fontSize: '1.75rem' }}>{formatMoney(book.price)}</span>
            {book.coverPrice > book.price && (
              <>
                <span className="price-old">{formatMoney(book.coverPrice)}</span>
                <span className="badge badge--new">-{discountPercent(book)}%</span>
              </>
            )}
          </div>

          {sold ? (
            <p style={{ marginTop: 20 }}><SoldBadge /></p>
          ) : (
            <>
              <p className="stock" style={{ marginTop: 16, fontWeight: 600 }}>Còn 1 cuốn duy nhất</p>
              <div className="pdp__actions">
                <button className="btn btn--primary" onClick={buyNow}>Mua ngay</button>
                <button className="btn" onClick={addToCart}>Thêm vào giỏ</button>
                <button
                  className={`btn fav-btn${isFav ? ' on' : ''}`}
                  aria-label={isFav ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'}
                  aria-pressed={isFav}
                  title={isFav ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'}
                  onClick={() => requireLogin((u) => {
                    // Đã đăng nhập: bật/tắt. Vừa đăng nhập xong: lưu luôn nếu chưa có (làm tiếp hành động đang dở).
                    if (user || !u.favorites.includes(book.sku)) toggleFavorite(book.sku);
                  })}
                >
                  {isFav ? '♥' : '♡'}
                </button>
              </div>
              <p className="small muted">{hasRealPhotos ? 'Ảnh là ảnh thật của đúng cuốn bạn nhận.' : 'Ảnh minh họa, sẽ cập nhật ảnh thật'}</p>
            </>
          )}
        </div>
      </div>

      <section className="pdp__section">
        <h2>Thông tin sách</h2>
        <table className="spec-table">
          <tbody>
            {details.map(([k, v]) => <tr key={k}><th>{k}</th><td><Value v={v} /></td></tr>)}
          </tbody>
        </table>
      </section>

      <section className="pdp__section">
        <h2>Chính sách</h2>
        <div className="info-grid info-grid--3">
          <div className="info-box"><h3>Đổi trả</h3><p className="small muted" style={{ margin: 0 }}>Đổi trả trong 3 ngày nếu sách khác mô tả.</p></div>
          <div className="info-box"><h3>Vận chuyển</h3><p className="small muted" style={{ margin: 0 }}>Đóng gói chống ẩm, gửi trong 1–2 ngày làm việc, phí đồng giá {formatMoney(SHIPPING_FEE)}.</p></div>
          <div className="info-box"><h3>Cam kết mô tả</h3><p className="small muted" style={{ margin: 0 }}>Tình trạng ghi rõ từng lỗi.</p></div>
        </div>
      </section>

      <section className="pdp__section">
        <h2>Đánh giá từ người đọc</h2>
        {reviews.length === 0 ? (
          <p className="muted">Chưa có đánh giá nào. Bạn đọc xong cuốn này thì chia sẻ cảm nhận nhé.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
            {matchedLive?.reviewCount > 0 && (
              <p className="small muted" style={{ margin: 0 }}>
                Trung bình <strong>{matchedLive.avgRating}/5</strong> ({matchedLive.reviewCount} đánh giá đã duyệt)
              </p>
            )}
            {reviews.map((r) => (
              <div key={r.id} className="panel" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div>
                    <strong>{r.displayName}</strong>
                    {r.verifiedBuyer && <span className="badge badge--new" style={{ marginLeft: 8 }}>Đã mua tại Soil Sách</span>}
                  </div>
                  <span className="small muted">
                    {r.rating}/5 ★ {r.status === 'pending' && '· Chờ duyệt'}
                  </span>
                </div>
                {r.body && <p style={{ margin: '6px 0 0' }}>{r.body}</p>}
                {Array.isArray(r.images) && r.images.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {r.images.map((src, i) => (
                      <img key={src} src={src} alt={`Ảnh đánh giá ${i + 1}`} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 6 }} />
                    ))}
                  </div>
                )}
                {r.status === 'approved' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                    {user?.id === r.userId ? (
                      r.helpfulCount > 0 && (
                        <span className="small muted">{r.helpfulCount} người thấy hữu ích</span>
                      )
                    ) : r.helpfulByMe ? (
                      <button type="button" className="helpful-btn on" disabled>
                        Đã thấy hữu ích ({r.helpfulCount ?? 0})
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="helpful-btn"
                        disabled={helpfulBusyId === r.id}
                        onClick={() => voteHelpful(r)}
                      >
                        Hữu ích{r.helpfulCount > 0 ? ` (${r.helpfulCount})` : ''}
                      </button>
                    )}
                    {helpfulErrors[r.id] && (
                      <span className="field__error" role="alert" style={{ margin: 0 }}>{helpfulErrors[r.id]}</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {reviewSent ? (
          <p className="ok-text" role="status">Cảm ơn bạn! Đánh giá đang chờ Soil Sách duyệt. Điểm Xanh (nếu đủ điều kiện) sẽ được cộng sau khi duyệt.</p>
        ) : reviewing && user ? (
          <ReviewForm
            book={book}
            onDone={(created) => {
              setReviewing(false);
              setReviewSent(true);
              if (created) {
                setLiveDetail((prev) =>
                  prev?.slug === slug
                    ? { ...prev, reviews: [created, ...(prev.reviews || []).filter((x) => x.id !== created.id)] }
                    : prev
                );
              }
            }}
            onCancel={() => setReviewing(false)}
          />
        ) : (
          <button className="btn btn--primary btn--small" onClick={() => requireLogin(() => setReviewing(true))}>Viết đánh giá</button>
        )}
      </section>

      <section className="pdp__section">
        <h2>Sách liên quan</h2>
        <div className="book-grid">
          {relatedBooks(book).map((b) => <BookCard key={b.id} book={b} />)}
        </div>
      </section>

      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button className="btn btn--small" onClick={() => setToast(null)}>Tiếp tục mua sắm</button>
          <Link className="btn btn--small btn--primary" to="/gio-hang">Xem giỏ hàng</Link>
        </div>
      )}
    </div>
  );
}
