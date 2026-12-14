import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ReactCrop from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { PostStatusBadge, TypeTag, isMediaImage } from '../components/Community.jsx';
import { api } from '../lib/api.js';
import { POINT_VALUE, useAuth } from '../lib/auth.jsx';
import { refreshBooks } from '../lib/books.js';
import { BUYBACK_STATUS, deliveryLabel } from '../lib/buyback.js';
import { CATEGORIES, CONDITIONS } from '../lib/constants.js';
import { calcContentPoints, formatDate, formatMoney, formatPoints, isTbd, normalize } from '../lib/format.js';
import { ORDER_STEPS, orderStatusLabel, paymentLabel } from '../lib/orders.js';
import { usePollSync } from '../lib/sync.js';
import { uploadImages } from '../lib/upload.js';
import { DEFAULT_LOGO_URL, getLogoUrl, setLogoUrl, subscribeLogo } from '../lib/settings.js';
import { slugify } from '../../shared/rules.js';

const TABS = [
  ['don-hang', 'Đơn hàng'],
  ['thu-mua', 'Thu mua'],
  ['danh-gia', 'Đánh giá'],
  ['cong-dong', 'Cộng đồng'],
  ['lien-he', 'Liên hệ'],
  ['kho-sach', 'Kho sách'],
  ['thong-ke', 'Thống kê'],
  ['quan-tri-vien', 'Quản trị viên'],
  ['cai-dat', 'Cài đặt'],
];

const ORDER_STATUS_OPTIONS = [
  ...ORDER_STEPS.map((s, i) => [i, `${i} · ${s.name}`]),
  [5, '5 · Đã hủy'],
  [6, '6 · Đã trả hàng'],
];

const FILTERS = {
  'don-hang': [['', 'Tất cả'], ...ORDER_STATUS_OPTIONS.map(([v, label]) => [String(v), label])],
  'thu-mua': [['', 'Tất cả'], ...Object.values(BUYBACK_STATUS).map((s) => [s, s])],
  'danh-gia': [['', 'Tất cả'], ['pending', 'Chờ duyệt'], ['approved', 'Đã duyệt'], ['rejected', 'Từ chối']],
  'cong-dong': [['', 'Tất cả'], ['pending', 'Chờ duyệt'], ['published', 'Đang hiện'], ['hidden', 'Đã ẩn']],
  'lien-he': [['', 'Tất cả'], ['new', 'Mới'], ['resolved', 'Đã xử lý']],
  'kho-sach': [['', 'Tất cả'], ['available', 'Còn hàng'], ['sold', 'Đã bán'], ['hidden', 'Đang ẩn']],
};

const TAB_ENDPOINTS = {
  'don-hang': ['/api/admin/orders', 'orders'],
  'thu-mua': ['/api/admin/buybacks', 'requests'],
  'danh-gia': ['/api/admin/reviews', 'reviews'],
  'cong-dong': ['/api/admin/community/posts', 'posts'],
  'lien-he': ['/api/admin/contact', 'messages'],
  'kho-sach': ['/api/admin/books', 'books'],
  'thong-ke': ['/api/admin/stats', null],
  'quan-tri-vien': ['/api/admin/admins', 'admins'],
  'cai-dat': ['/api/settings/logo', null],
};

const STATS_DAYS = [7, 14, 30, 90];

const REVIEW_STATUS_LABEL = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
};

function MediaThumbs({ items = [], prefix = 'Ảnh' }) {
  const media = items.filter((s) => typeof s === 'string' && s.trim());
  if (!media.length) return null;
  return (
    <div className="admin-thumbs">
      {media.map((src, i) =>
        isMediaImage(src) ? (
          <a key={`${src}-${i}`} href={src} target="_blank" rel="noopener noreferrer" title="Mở ảnh lớn">
            <img src={src} alt={`${prefix} ${i + 1}`} />
          </a>
        ) : (
          <span key={`${src}-${i}`} className="small muted">{src}</span>
        )
      )}
    </div>
  );
}

function OrdersTab({ items, busyKey, onUpdated, setError }) {
  const [drafts, setDrafts] = useState({});

  const getDraft = (o) =>
    drafts[o.code] || {
      status: o.status,
      paymentConfirmed: o.paymentConfirmed,
      cancelReason: o.cancelReason || '',
    };

  const setDraft = (code, patch) =>
    setDrafts((cur) => ({ ...cur, [code]: { ...(cur[code] || {}), ...patch } }));

  const saveOrder = async (order) => {
    const d = getDraft(order);
    const nextStatus = Number(d.status);
    if (nextStatus === 5 && order.status !== 5) {
      if (!window.confirm(`Xác nhận hủy đơn ${order.code}? Sách và Điểm Xanh (nếu có) sẽ được hoàn lại.`)) {
        return;
      }
    }
    setError('');
    await onUpdated(`order:${order.code}`, async () => {
      const payload = {
        status: nextStatus,
        paymentConfirmed: Boolean(d.paymentConfirmed),
        ...(nextStatus === 5 || nextStatus === 6 || d.cancelReason ? { cancelReason: d.cancelReason || '' } : {}),
      };
      const data = await api(`/api/admin/orders/${encodeURIComponent(order.code)}/status`, {
        method: 'POST',
        body: payload,
      });
      setDrafts((cur) => {
        const next = { ...cur };
        delete next[order.code];
        return next;
      });
      if (nextStatus === 5 && order.status !== 5) {
        refreshBooks();
      }
      return { match: (x) => x.code === order.code, value: data.order };
    });
  };

  return (
    <div className="admin-list">
      {items.map((o) => {
        const d = getDraft(o);
        const busy = busyKey === `order:${o.code}`;
        const address = [
          o.recipient?.address,
          o.recipient?.ward,
          o.recipient?.district,
          o.recipient?.province,
        ]
          .filter(Boolean)
          .join(', ');
        const showReason = Number(d.status) === 5 || Number(d.status) === 6 || Boolean(o.cancelReason);

        return (
          <article key={o.code} className="panel admin-row">
            <div className="admin-row__head">
              <div>
                <strong>{o.code}</strong>
                <span className="small muted"> · {formatDate(o.createdAt, true)}</span>
              </div>
              <span className={`status-pill${o.status === 5 || o.status === 6 ? ' closed' : ''}`}>
                {orderStatusLabel(o)}
              </span>
            </div>

            <div className="admin-row__body small">
              <p>
                <strong>Người nhận:</strong> {o.recipient?.name} · {o.recipient?.phone}
                {o.recipient?.email ? ` · ${o.recipient.email}` : ''}
                <br />
                <strong>Địa chỉ:</strong> {address}
                {o.recipient?.note ? (
                  <>
                    <br />
                    <strong>Ghi chú:</strong> {o.recipient.note}
                  </>
                ) : null}
              </p>
              <p>
                <strong>Thanh toán:</strong> {paymentLabel(o.payment)} ·{' '}
                {o.paymentConfirmed ? 'Đã xác nhận thanh toán' : 'Chưa xác nhận thanh toán'}
              </p>
              <ul className="admin-books">
                {(o.items || []).map((it) => (
                  <li key={it.sku}>
                    {it.title} ({it.sku}) — {formatMoney(it.price)}
                  </li>
                ))}
              </ul>
              <p>
                Tạm tính {formatMoney(o.subtotal)} + Phí ship {formatMoney(o.shippingFee)}
                {o.pointsUsed > 0 ? ` − ${formatPoints(o.pointsUsed)} Điểm Xanh (${formatMoney(o.pointsDiscount)})` : ''}
                {' · '}
                <strong>Tổng: {formatMoney(o.total)}</strong>
              </p>
              {o.cancelReason && <p className="muted">Lý do: {o.cancelReason}</p>}
            </div>

            <div className="admin-actions">
              <select
                className="input admin-select"
                aria-label={`Trạng thái đơn ${o.code}`}
                disabled={busy || o.status === 5}
                value={d.status}
                onChange={(e) => setDraft(o.code, { ...d, status: Number(e.target.value) })}
              >
                {ORDER_STATUS_OPTIONS.map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>

              <label className="check">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={Boolean(d.paymentConfirmed)}
                  onChange={(e) => setDraft(o.code, { ...d, paymentConfirmed: e.target.checked })}
                />
                <span>Đã thanh toán</span>
              </label>

              {showReason && (
                <input
                  className="input admin-reason"
                  placeholder="Lý do hủy / trả hàng"
                  maxLength={300}
                  disabled={busy}
                  value={d.cancelReason}
                  onChange={(e) => setDraft(o.code, { ...d, cancelReason: e.target.value })}
                />
              )}

              <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => saveOrder(o)}>
                {busy ? 'Đang lưu...' : 'Cập nhật'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function BuybacksTab({ items, busyKey, onUpdated, setError }) {
  const S = BUYBACK_STATUS;
  const [offers, setOffers] = useState({});
  const [reasons, setReasons] = useState({});

  const transition = async (r, nextStatus, extra = {}) => {
    setError('');
    if (nextStatus === S.QUOTED) {
      const pts = Number(offers[r.id]);
      if (!Number.isInteger(pts) || pts < 1) {
        setError('Vui lòng nhập số Điểm Xanh báo giá hợp lệ (>= 1).');
        return;
      }
      extra.offerPoints = pts;
    }
    if ((nextStatus === S.REJECTED || nextStatus === S.CANCELLED) && !window.confirm(`Xác nhận chuyển ${r.code} sang "${nextStatus}"?`)) {
      return;
    }
    await onUpdated(`bb:${r.id}`, async () => {
      const data = await api(`/api/admin/buybacks/${encodeURIComponent(r.id)}/status`, {
        method: 'POST',
        body: { status: nextStatus, ...extra },
      });
      return { match: (x) => x.id === r.id, value: { ...r, ...data.request } };
    });
  };

  return (
    <div className="admin-list">
      {items.map((r) => {
        const busy = busyKey === `bb:${r.id}`;
        const closed = [S.DONE, S.REJECTED, S.CANCELLED].includes(r.status);
        const canReject = [S.NEW, S.REVIEWING, S.QUOTED, S.RECEIVED].includes(r.status);

        return (
          <article key={r.id} className="panel admin-row">
            <div className="admin-row__head">
              <div>
                <strong>{r.code}</strong> · <strong>{r.title}</strong>
                <span className="small muted"> · {formatDate(r.createdAt, true)}</span>
              </div>
              <span className={`status-pill${closed ? ' closed' : ''}`}>{r.status}</span>
            </div>

            <div className="admin-row__body small">
              <p>
                <strong>Người bán:</strong> {r.seller?.displayName || 'Thành viên'}
                {r.seller?.username ? ` (@${r.seller.username})` : ''}
                {r.seller?.email ? ` · ${r.seller.email}` : ''}
                {r.seller?.phone ? ` · ${r.seller.phone}` : ''}
              </p>
              <p>
                <strong>Thông tin sách:</strong> {r.author}
                {r.publisher ? ` · ${r.publisher}` : ''}
                {r.year ? ` (${r.year})` : ''}
                {r.isbn ? ` · ISBN ${r.isbn}` : ''} · {r.categories?.join(', ')} · {r.quantity} cuốn
              </p>
              <p>
                <strong>Tình trạng:</strong> {r.condition} · Ố vàng: {r.yellowing} · Ghi chú/gạch chân: {r.markings} · Rách bìa: {r.coverTear} · Mất trang: {r.missingPages}
                <br />
                <strong>Giao sách:</strong> {deliveryLabel(r.delivery)}
                {r.note ? (
                  <>
                    <br />
                    <strong>Ghi chú:</strong> {r.note}
                  </>
                ) : null}
              </p>
              {r.offerPoints != null && (
                <p>
                  <strong>Báo giá:</strong> <span className="ok-text">{formatPoints(r.offerPoints)} Điểm Xanh</span> ({formatMoney(r.offerPoints * POINT_VALUE)})
                </p>
              )}
              {r.cancelReason && <p className="muted">Lý do: {r.cancelReason}</p>}
              <MediaThumbs items={r.photos} prefix="Ảnh thu mua" />
            </div>

            {!closed && (
              <div className="admin-actions">
                {r.status === S.NEW && (
                  <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => transition(r, S.REVIEWING)}>
                    Bắt đầu xem xét
                  </button>
                )}
                {r.status === S.REVIEWING && (
                  <>
                    <input
                      type="number"
                      min={1}
                      className="input admin-points"
                      placeholder="Điểm (100 = 1.000đ)"
                      aria-label={`Điểm đề xuất cho ${r.code}`}
                      disabled={busy}
                      value={offers[r.id] ?? ''}
                      onChange={(e) => setOffers((cur) => ({ ...cur, [r.id]: e.target.value }))}
                    />
                    <span className="small muted">= {formatMoney(Math.max(0, Math.trunc(Number(offers[r.id]) || 0)) * POINT_VALUE)}</span>
                    <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => transition(r, S.QUOTED)}>
                      Gửi báo giá
                    </button>
                  </>
                )}
                {r.status === S.ACCEPTED && (
                  <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => transition(r, S.RECEIVED)}>
                    Xác nhận đã nhận sách
                  </button>
                )}
                {r.status === S.RECEIVED && (
                  <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => transition(r, S.DONE)}>
                    Hoàn tất &amp; cộng điểm
                  </button>
                )}

                <input
                  className="input admin-reason"
                  placeholder="Lý do hủy (nếu hủy)"
                  maxLength={300}
                  disabled={busy}
                  value={reasons[r.id] ?? ''}
                  onChange={(e) => setReasons((cur) => ({ ...cur, [r.id]: e.target.value }))}
                />
                {canReject && (
                  <button type="button" className="btn btn--small" disabled={busy} onClick={() => transition(r, S.REJECTED)}>
                    Từ chối
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--small"
                  disabled={busy}
                  onClick={() => transition(r, S.CANCELLED, { cancelReason: reasons[r.id] || '' })}
                >
                  Hủy
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function ReviewsTab({ items, busyKey, onUpdated, setError }) {
  const moderate = async (rev, decision) => {
    setError('');
    await onUpdated(`rev:${rev.id}`, async () => {
      const data = await api(`/api/admin/reviews/${encodeURIComponent(rev.id)}/moderate`, {
        method: 'POST',
        body: { decision },
      });
      return { match: (x) => x.id === rev.id, value: { ...rev, ...data.review } };
    });
  };

  return (
    <div className="admin-list">
      {items.map((rev) => {
        const busy = busyKey === `rev:${rev.id}`;
        const pointsPreview = calcContentPoints(rev.body, rev.images);
        return (
          <article key={rev.id} className="panel admin-row">
            <div className="admin-row__head">
              <div>
                <Link to={`/book/${rev.bookSlug || rev.bookSku}`}><strong>{rev.bookTitle}</strong></Link>
                <span className="small muted"> ({rev.bookSku}) · {formatDate(rev.createdAt, true)}</span>
              </div>
              <span className={`status-pill${rev.status === 'rejected' ? ' closed' : ''}`}>
                {REVIEW_STATUS_LABEL[rev.status] || rev.status}
                {rev.status === 'approved' && rev.pointsAwarded ? ` (+${formatPoints(rev.pointsAwarded)} điểm)` : ''}
              </span>
            </div>

            <div className="admin-row__body small">
              <p>
                <strong>{rev.displayName}</strong>
                {rev.username ? ` (@${rev.username})` : ''} · {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)} ({rev.rating}/5)
                {rev.verifiedBuyer && <> · <span className="badge badge--new">Đã mua tại Soil Sách</span></>}
                {rev.helpfulCount > 0 && ` · ${rev.helpfulCount} hữu ích`}
              </p>
              <p>{rev.body}</p>
              <MediaThumbs items={rev.images} prefix="Ảnh đánh giá" />
            </div>

            {rev.status === 'pending' && (
              <div className="admin-actions">
                <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => moderate(rev, 'approved')}>
                  Duyệt (+{formatPoints(pointsPreview)} điểm)
                </button>
                <button type="button" className="btn btn--small" disabled={busy} onClick={() => moderate(rev, 'rejected')}>
                  Từ chối
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function CommunityTab({ items, busyKey, onUpdated, setError }) {
  const moderate = async (post, patch) => {
    setError('');
    await onUpdated(`post:${post.id}`, async () => {
      const data = await api(`/api/admin/community/posts/${encodeURIComponent(post.id)}/moderate`, {
        method: 'POST',
        body: patch,
      });
      return { match: (x) => x.id === post.id, value: data.post };
    });
  };

  return (
    <div className="admin-list">
      {items.map((p) => {
        const busy = busyKey === `post:${p.id}`;
        const pointsPreview = p.status === 'pending' && !p.pointsAwarded ? calcContentPoints(p.body, p.images) : 0;
        return (
          <article key={p.id} className="panel admin-row">
            <div className="admin-row__head">
              <div className="admin-badges">
                <TypeTag type={p.type} />
                <PostStatusBadge status={p.status} showPublished />
                {p.pinned && <span className="badge badge--new">Đã ghim</span>}
                {p.pointsAwarded > 0 && <span className="badge badge--new">Đã cộng +{formatPoints(p.pointsAwarded)} điểm</span>}
                {p.author?.isOfficial && <span className="role-tag role-tag--official">Soil Sách</span>}
                <span className="small muted">
                  {p.author?.displayName} {p.author?.username ? `(@${p.author.username})` : ''} · {formatDate(p.createdAt, true)}{p.updatedAt ? ' · đã sửa' : ''}
                </span>
              </div>
              <Link className="small" to={`/cong-dong/${p.id}`}>Xem bài</Link>
            </div>

            <div className="admin-row__body small">
              {p.title && <p style={{ margin: '0 0 4px' }}><strong>{p.title}</strong></p>}
              <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{p.body || ''}</p>
              <MediaThumbs items={p.images} prefix="Ảnh bài viết" />
              {(p.book || p.bookSku) && (
                <p style={{ margin: '6px 0 0' }}>
                  Sách gắn kèm: <Link to={`/book/${p.book?.slug || p.bookSku}`}>{p.book?.title || p.bookSku}</Link>
                </p>
              )}
              {p.tags?.length > 0 && (
                <p className="muted" style={{ margin: '4px 0 0' }}>{p.tags.join(' ')}</p>
              )}
            </div>

            <div className="admin-actions">
              {p.status === 'pending' && (
                <>
                  <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => moderate(p, { status: 'published' })}>
                    {pointsPreview > 0 ? `Duyệt đăng (+${formatPoints(pointsPreview)} điểm)` : 'Duyệt đăng'}
                  </button>
                  <button type="button" className="btn btn--small" disabled={busy} onClick={() => moderate(p, { status: 'hidden' })}>
                    Từ chối / Ẩn
                  </button>
                </>
              )}
              {p.status === 'published' && (
                <>
                  <button type="button" className="btn btn--small" disabled={busy} onClick={() => moderate(p, { pinned: !p.pinned })}>
                    {p.pinned ? 'Bỏ ghim' : 'Ghim'}
                  </button>
                  <button type="button" className="btn btn--small" disabled={busy} onClick={() => moderate(p, { status: 'hidden', pinned: false })}>
                    Ẩn bài
                  </button>
                </>
              )}
              {p.status === 'hidden' && (
                <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => moderate(p, { status: 'published' })}>
                  Duyệt đăng
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function ContactTab({ items, busyKey, onUpdated, setError }) {
  const toggle = async (msg) => {
    setError('');
    const nextStatus = msg.status === 'new' ? 'resolved' : 'new';
    await onUpdated(`contact:${msg.id}`, async () => {
      const data = await api(`/api/admin/contact/${encodeURIComponent(msg.id)}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      return { match: (x) => x.id === msg.id, value: data.contact };
    });
  };

  return (
    <div className="admin-list">
      {items.map((m) => {
        const busy = busyKey === `contact:${m.id}`;
        return (
          <article key={m.id} className="panel admin-row">
            <div className="admin-row__head">
              <div>
                <strong>{m.id}</strong> · {m.topic}
                {m.orderCode ? ` · Đơn ${m.orderCode}` : ''}
                <span className="small muted"> · {formatDate(m.createdAt, true)}</span>
              </div>
              <span className={`status-pill${m.status === 'resolved' ? ' closed' : ''}`}>
                {m.status === 'resolved' ? 'Đã xử lý' : 'Mới'}
              </span>
            </div>

            <div className="admin-row__body small">
              <p><strong>{m.name}</strong> · {m.contact}</p>
              <p style={{ whiteSpace: 'pre-line' }}>{m.message}</p>
            </div>

            <div className="admin-actions">
              <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={() => toggle(m)}>
                {m.status === 'new' ? 'Đánh dấu đã xử lý' : 'Mở lại'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

const BOOK_CHECKLIST = [
  ['yellowing', 'Ố vàng', ['Không', 'Nhẹ', 'Nhiều']],
  ['markings', 'Ghi chú, gạch chân', ['Không', 'Có']],
  ['coverTear', 'Rách bìa', ['Không', 'Có']],
  ['missingPages', 'Mất trang', ['Không', 'Có']],
  ['clearPrint', 'Chữ in rõ ràng', ['Có', 'Không']],
];
const DEFAULT_CHECKLIST = { yellowing: 'Không', markings: 'Không', coverTear: 'Không', missingPages: 'Không', clearPrint: 'Có' };
const BOOK_TEXT_FIELDS = [
  ['originalTitle', 'Tên gốc'], ['authorCountry', 'Quốc gia tác giả'], ['language', 'Ngôn ngữ'], ['translator', 'Dịch giả'],
  ['publisher', 'Nhà xuất bản'], ['year', 'Năm xuất bản'], ['pages', 'Số trang'], ['size', 'Kích thước'],
  ['binding', 'Loại bìa'], ['isbn', 'ISBN'],
];
const MAX_BOOK_PHOTOS = 8;
const todayVn = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const bookStr = (v) => (typeof v === 'string' && !isTbd(v) ? v : '');

const blankBookForm = () => ({
  title: '', slug: '', slugTouched: false, author: '', categories: [], condition: CONDITIONS[0].name,
  available: true, hidden: false, price: '', coverPrice: '', priceReason: '', photos: [], flaw: '', sellerNote: '',
  checklist: { ...DEFAULT_CHECKLIST }, listedAt: todayVn(),
  ...Object.fromEntries(BOOK_TEXT_FIELDS.map(([k]) => [k, ''])),
});

const bookToForm = (b) => ({
  ...blankBookForm(),
  ...Object.fromEntries(BOOK_TEXT_FIELDS.map(([k]) => [k, bookStr(b[k])])),
  title: b.title, slug: b.slug, slugTouched: true, author: b.author, categories: b.categories || [], condition: b.condition,
  available: b.available, hidden: b.hidden, price: String(b.price ?? ''), coverPrice: b.coverPrice == null ? '' : String(b.coverPrice),
  priceReason: bookStr(b.priceReason), photos: b.photos || [], flaw: bookStr(b.flaw), sellerNote: bookStr(b.sellerNote),
  checklist: { ...DEFAULT_CHECKLIST, ...(b.checklist || {}) }, listedAt: b.listedAt || '',
});

function BookModal({ book, onClose, onSaved }) {
  const isNew = !book;
  const [form, setForm] = useState(() => (book ? bookToForm(book) : blankBookForm()));
  const [initial] = useState(() => JSON.stringify(form));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const dirty = JSON.stringify(form) !== initial;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const fieldErr = (k) => errors[k] && <p className="field__error" role="alert">{errors[k]}</p>;

  const close = () => {
    if (progress || saving) return;
    if (dirty && !window.confirm('Bạn có thay đổi chưa lưu. Đóng và bỏ thay đổi?')) return;
    onClose();
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  const dialogRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector('input:not([readonly])')?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, []);

  const onTitle = (v) => setForm((f) => ({ ...f, title: v, ...(f.slugTouched ? {} : { slug: slugify(v) }) }));
  const movePhoto = (i, to) => setForm((f) => {
    const ph = [...f.photos];
    [ph[i], ph[to]] = [ph[to], ph[i]];
    return { ...f, photos: ph };
  });
  const setCover = (i) => setForm((f) => ({ ...f, photos: [f.photos[i], ...f.photos.filter((_, j) => j !== i)] }));

  const onFiles = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, MAX_BOOK_PHOTOS - form.photos.length);
    e.target.value = '';
    if (!files.length) return;
    setProgress({ done: 0, total: files.length });
    setErrors((cur) => ({ ...cur, photos: undefined }));
    try {
      const { error } = await uploadImages(files, {
        scope: 'books',
        ...(book ? { sku: book.sku } : {}),
        allowedTypes: new Set(['image/jpeg', 'image/png', 'image/webp']),
        onEach: (url) => setForm((f) => ({ ...f, photos: [...f.photos, url].slice(0, MAX_BOOK_PHOTOS) })),
        onProgress: (done, total) => setProgress({ done, total }),
      });
      if (error) setErrors((cur) => ({ ...cur, photos: error }));
    } catch (err) {
      setErrors((cur) => ({ ...cur, photos: err?.message || 'Không thể tải ảnh lên.' }));
    } finally {
      setProgress(null);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving || progress) return;
    const payload = {
      title: form.title, author: form.author, categories: form.categories, condition: form.condition,
      available: form.available, hidden: form.hidden, price: form.price === '' ? null : Number(form.price),
      coverPrice: form.coverPrice === '' ? null : Number(form.coverPrice), priceReason: form.priceReason,
      photos: form.photos, flaw: form.flaw, sellerNote: form.sellerNote, checklist: form.checklist, listedAt: form.listedAt,
      slug: isNew && !form.slugTouched ? '' : form.slug,
      ...Object.fromEntries(BOOK_TEXT_FIELDS.map(([k]) => [k, form[k]])),
    };
    setSaving(true);
    setErrors({});
    try {
      const url = isNew ? '/api/admin/books' : `/api/admin/books/${encodeURIComponent(book.sku)}`;
      await api(url, { method: isNew ? 'POST' : 'PATCH', body: payload });
      onSaved();
    } catch (err) {
      setErrors({ ...(err?.fieldErrors || {}), form: err?.message || 'Không thể lưu sách.' });
    } finally {
      setSaving(false);
    }
  };

  const text = (k, label, props = {}) => (
    <div className={`field${errors[k] ? ' field--error' : ''}`}>
      <label htmlFor={`bk-${k}`}>{label}</label>
      <input id={`bk-${k}`} className="input" value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} />
      {fieldErr(k)}
    </div>
  );

  return (
    <div className="bk-modal" ref={dialogRef} role="dialog" aria-modal="true" aria-label={isNew ? 'Thêm sách mới' : `Sửa sách ${book.sku}`}>
      <form className="bk-modal__box" onSubmit={submit} noValidate>
        <div className="bk-modal__head">
          <h2 style={{ margin: 0 }}>{isNew ? 'Thêm sách mới' : `Sửa sách ${book.sku}`}</h2>
          <button type="button" className="btn btn--small" disabled={saving || Boolean(progress)} onClick={close}>Đóng</button>
        </div>
        <div className="bk-modal__body">
          <h3 className="form-subhead">Thông tin chính</h3>
          <div className="form-grid form-grid--2">
            <div className="field"><label htmlFor="bk-sku">Mã SKU</label><input id="bk-sku" className="input" readOnly value={book ? book.sku : 'Tự sinh khi lưu'} /></div>
            <div className={`field${errors.title ? ' field--error' : ''}`}>
              <label htmlFor="bk-title">Tên sách <span className="req">*</span></label>
              <input id="bk-title" className="input" value={form.title} onChange={(e) => onTitle(e.target.value)} />
              {fieldErr('title')}
            </div>
            <div className={`field${errors.slug ? ' field--error' : ''}`}>
              <label htmlFor="bk-slug">Slug</label>
              <input id="bk-slug" className="input" value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value, slugTouched: true }))} />
              <p className="small muted" style={{ margin: '4px 0 0' }}>/book/{form.slug || '…'}</p>
              {fieldErr('slug')}
            </div>
            {text('author', 'Tác giả *')}
          </div>

          <fieldset className="filter-group" style={{ marginTop: 12 }}>
            <legend>Thể loại *</legend>
            <div className="chips">
              {CATEGORIES.map((c) => {
                const on = form.categories.includes(c.name);
                return (
                  <button type="button" key={c.slug} className={`chip${on ? ' active' : ''}`} aria-pressed={on}
                    onClick={() => set('categories', on ? form.categories.filter((x) => x !== c.name) : [...form.categories, c.name])}>
                    {c.name}
                  </button>
                );
              })}
            </div>
            {fieldErr('categories')}
          </fieldset>

          <div className="form-grid form-grid--2" style={{ marginTop: 12 }}>
            <div className={`field${errors.condition ? ' field--error' : ''}`}>
              <label htmlFor="bk-condition">Tình trạng *</label>
              <select id="bk-condition" className="input" value={form.condition} onChange={(e) => set('condition', e.target.value)}>
                {CONDITIONS.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
              {fieldErr('condition')}
            </div>
            <div className="field">
              <label htmlFor="bk-available">Trạng thái bán</label>
              <select id="bk-available" className="input" value={form.available ? '1' : '0'} onChange={(e) => set('available', e.target.value === '1')}>
                <option value="1">Còn hàng</option>
                <option value="0">ĐÃ BÁN</option>
              </select>
              {fieldErr('available')}
            </div>
            <div className="field">
              <label htmlFor="bk-hidden">Hiển thị trên cửa hàng</label>
              <select id="bk-hidden" className="input" value={form.hidden ? '1' : '0'} onChange={(e) => set('hidden', e.target.value === '1')}>
                <option value="0">Đang hiện</option>
                <option value="1">Đang ẩn</option>
              </select>
            </div>
            {text('listedAt', 'Ngày lên kệ', { type: 'date' })}
          </div>

          <h3 className="form-subhead">Giá</h3>
          <div className="form-grid form-grid--2">
            {text('price', 'Giá bán (đ) *', { type: 'number', min: 1, inputMode: 'numeric' })}
            {text('coverPrice', 'Giá bìa (đ)', { type: 'number', min: 0, inputMode: 'numeric' })}
            <div className="form-grid__full">{text('priceReason', 'Lý do giá')}</div>
          </div>

          <h3 className="form-subhead">Ảnh ({form.photos.length}/{MAX_BOOK_PHOTOS}) — ảnh số 1 là ảnh bìa</h3>
          <div className="bk-photos">
            {form.photos.map((src, i) => (
              <div key={`${src}-${i}`} className="bk-photo">
                <img src={src} alt={`Ảnh ${i + 1}`} />
                {i === 0 && <span className="status-pill bk-photo__cover">Bìa</span>}
                <div className="bk-photo__ops">
                  {i > 0 && <button type="button" className="btn btn--small" onClick={() => setCover(i)}>Đặt làm bìa</button>}
                  <button type="button" className="btn btn--small" aria-label="Chuyển sang trái" disabled={i === 0} onClick={() => movePhoto(i, i - 1)}>←</button>
                  <button type="button" className="btn btn--small" aria-label="Chuyển sang phải" disabled={i === form.photos.length - 1} onClick={() => movePhoto(i, i + 1)}>→</button>
                  <button type="button" className="btn btn--small" aria-label="Gỡ ảnh" onClick={() => set('photos', form.photos.filter((_, j) => j !== i))}>×</button>
                </div>
              </div>
            ))}
          </div>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onFiles}
            disabled={Boolean(progress) || form.photos.length >= MAX_BOOK_PHOTOS} aria-label="Tải ảnh sách lên" />
          {progress && <p className="small muted" role="status">Đang tải ảnh {progress.done}/{progress.total}…</p>}
          {fieldErr('photos')}

          <h3 className="form-subhead">Tình trạng chi tiết</h3>
          <div className="form-grid form-grid--2">
            <div className={`field${errors.flaw ? ' field--error' : ''}`}>
              <label htmlFor="bk-flaw">Lỗi nổi bật</label>
              <input id="bk-flaw" className="input" value={form.flaw} onChange={(e) => set('flaw', e.target.value)} />
              {fieldErr('flaw')}
            </div>
            <div className={`field form-grid__full${errors.sellerNote ? ' field--error' : ''}`}>
              <label htmlFor="bk-note">Mô tả / ghi chú của người bán</label>
              <textarea id="bk-note" className="input" rows={3} value={form.sellerNote} onChange={(e) => set('sellerNote', e.target.value)} />
              {fieldErr('sellerNote')}
            </div>
            {BOOK_CHECKLIST.map(([k, label, opts]) => (
              <div className="field" key={k}>
                <label htmlFor={`bk-cl-${k}`}>{label}</label>
                <select id={`bk-cl-${k}`} className="input" value={form.checklist[k]}
                  onChange={(e) => set('checklist', { ...form.checklist, [k]: e.target.value })}>
                  {(opts.includes(form.checklist[k]) ? opts : [form.checklist[k], ...opts]).map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
          {fieldErr('checklist')}

          <h3 className="form-subhead">Thông tin xuất bản</h3>
          <div className="form-grid form-grid--2">
            {BOOK_TEXT_FIELDS.map(([k, label]) => <div key={k}>{text(k, label)}</div>)}
          </div>
        </div>
        <div className="bk-modal__foot">
          {errors.form && <p className="field__error" role="alert" style={{ margin: 0, flex: 1 }}>{errors.form}</p>}
          <button type="button" className="btn" disabled={saving || Boolean(progress)} onClick={close}>Hủy</button>
          <button type="submit" className="btn btn--primary" disabled={saving || Boolean(progress)}>
            {saving ? 'Đang lưu…' : progress ? 'Đang tải ảnh…' : 'Lưu sách'}
          </button>
        </div>
      </form>
    </div>
  );
}

function BooksTab({ items, onReload, setError }) {
  const [q, setQ] = useState('');
  const [busySku, setBusySku] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined: đóng, null: thêm mới, object: sửa
  const needle = normalize(q);
  const shown = needle
    ? items.filter((b) => [b.title, b.author, b.sku, b.slug, b.isbn, b.translator, b.publisher].some((f) => normalize(f || '').includes(needle)))
    : items;

  const quick = async (b, patch) => {
    if (busySku) return;
    setBusySku(b.sku);
    setError('');
    try {
      await api(`/api/admin/books/${encodeURIComponent(b.sku)}`, { method: 'PATCH', body: patch });
      refreshBooks();
      onReload();
    } catch (err) {
      setError(err?.message || 'Không thể cập nhật sách.');
    } finally {
      setBusySku('');
    }
  };
  const actions = (b) => (
    <div className="admin-actions bk-actions">
      <button type="button" className="btn btn--small" onClick={() => setEditing(b)}>Sửa</button>
      <button type="button" className="btn btn--small" disabled={Boolean(busySku)} onClick={() => quick(b, { available: !b.available })}>
        {b.available ? 'Đánh dấu ĐÃ BÁN' : 'Còn hàng'}
      </button>
      <button type="button" className="btn btn--small" disabled={Boolean(busySku)} onClick={() => quick(b, { hidden: !b.hidden })}>{b.hidden ? 'Hiện' : 'Ẩn'}</button>
      <Link className="btn btn--small" to={`/book/${b.slug}`} target="_blank">Xem</Link>
    </div>
  );
  const status = (b) => (
    <span className="admin-badges">
      <span className={`status-pill${b.available ? '' : ' closed'}`}>{b.available ? 'Còn hàng' : 'ĐÃ BÁN'}</span>
      {b.hidden && <span className="status-pill closed">Đang ẩn</span>}
    </span>
  );
  const thumb = (b) => (b.cover ? <img className="bk-thumb" src={b.cover} alt="" /> : <span className="bk-thumb bk-thumb--empty" aria-hidden="true" />);
  const price = (b) => (
    <>
      <strong>{formatMoney(b.price)}</strong>
      {b.coverPrice > b.price && <span className="small muted"> / bìa {formatMoney(b.coverPrice)}</span>}
    </>
  );

  return (
    <>
      <div className="admin-actions" style={{ borderTop: 0, paddingTop: 0, marginBottom: 16 }}>
        <input className="input admin-reason" type="search" placeholder="Tìm theo tên, tác giả, mã, slug, ISBN…" aria-label="Tìm sách" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn--primary" onClick={() => setEditing(null)}>+ Thêm sách mới</button>
      </div>
      {shown.length === 0 ? (
        <div className="panel"><p className="muted" style={{ margin: 0 }}>Không có sách nào phù hợp.</p></div>
      ) : (
        <>
          <div className="table-wrap bk-table">
            <table className="table">
              <thead><tr><th>Ảnh</th><th>Mã &amp; Slug</th><th>Sách</th><th>Giá</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {shown.map((b) => (
                  <tr key={b.sku}>
                    <td>{thumb(b)}</td>
                    <td><strong>{b.sku}</strong><div className="small muted">{b.slug}</div></td>
                    <td><strong>{b.title}</strong><div className="small">{b.author}</div><div className="small muted">{(b.categories || []).join(', ')} · {b.condition}</div></td>
                    <td>{price(b)}</td>
                    <td>{status(b)}</td>
                    <td>{actions(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-list bk-cards">
            {shown.map((b) => (
              <article key={b.sku} className="panel admin-row">
                <div className="bk-card__top">
                  {thumb(b)}
                  <div style={{ minWidth: 0 }}>
                    <strong>{b.title}</strong>
                    <div className="small">{b.author}</div>
                    <div className="small muted">{b.sku} · {b.condition}</div>
                  </div>
                </div>
                <div>{price(b)} {status(b)}</div>
                {actions(b)}
              </article>
            ))}
          </div>
        </>
      )}
      {editing !== undefined && (
        <BookModal book={editing} onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); refreshBooks(); onReload(); }} />
      )}
    </>
  );
}

const shortDay = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function RatioBar({ title, total, segments }) {
  return (
    <div className="stats-ratio">
      <div className="stats-ratio__head">
        <strong>{title}</strong>
        <span className="small muted">Tổng: {total}</span>
      </div>
      <div className="stats-bar" role="img" aria-label={`${title}: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`}>
        {total > 0 &&
          segments.map((s) =>
            s.value > 0 ? (
              <span
                key={s.label}
                className={`stats-bar__seg ${s.cls}`}
                style={{ width: `${(s.value / total) * 100}%` }}
                title={`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}
              />
            ) : null
          )}
      </div>
      <div className="stats-legend small">
        {segments.map((s) => (
          <span key={s.label} className="stats-legend__item">
            <span className={`stats-dot ${s.cls}`} aria-hidden="true" />
            {s.label}: <strong>{s.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

function StatsTab({ stats, days, onChangeDays, onNavigateTab }) {
  const { orders, daily = [], customers, inventory, reviews, operations } = stats;
  const maxRev = Math.max(...daily.map((d) => d.revenue), 0);
  const returnedOrders = Math.max(0, orders.total - orders.completed - orders.active - orders.cancelled);
  const xTickIndices = daily.length <= 7
    ? daily.map((_, i) => i)
    : [0, Math.floor((daily.length - 1) / 2), daily.length - 1];

  const kpis = [
    {
      label: `Doanh thu (${days} ngày)`,
      value: formatMoney(orders.revenue),
      sub: `${orders.total} đơn · ${orders.itemsSold} cuốn đã bán`,
    },
    {
      label: 'Tỷ lệ hoàn tất / hủy',
      value: `${orders.completionRate}%`,
      sub: `Hoàn tất ${orders.completed} · Đang xử lý ${orders.active} · Hủy ${orders.cancelled} (${orders.cancelRate}%)`,
    },
    {
      label: `Khách mua (${days} ngày) & Đánh giá`,
      value: `${customers.totalBuyers} khách`,
      sub: `Mới ${customers.newBuyers} · Mua lại ${customers.returningBuyers} · ${reviews.total > 0 ? `${reviews.avgRating}/5 ★ (${reviews.total})` : 'Chưa có đánh giá'}`,
    },
    {
      label: 'Giá trị tồn kho hiện tại',
      value: formatMoney(inventory.availableValue),
      sub: `${inventory.available}/${inventory.total} cuốn đang bán · Giảm Điểm Xanh ${formatMoney(orders.pointsDiscount)}`,
    },
  ];

  const W = 680;
  const H = 210;
  const pad = { l: 72, r: 12, t: 14, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const slotW = daily.length ? plotW / daily.length : plotW;
  const barW = Math.max(2, Math.min(28, slotW * 0.68));

  return (
    <div className="stats-wrap">
      <div className="stats-toolbar">
        <div className="admin-filters" style={{ marginBottom: 0 }}>
          {STATS_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              className={`btn btn--small${days === d ? ' btn--primary' : ''}`}
              onClick={() => onChangeDays(d)}
            >
              {d} ngày
            </button>
          ))}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Đơn hàng &amp; khách mua tính trong {days} ngày gần nhất; tồn kho &amp; vận hành tính theo hiện tại.
        </p>
      </div>

      <div className="stats-grid">
        {kpis.map((k) => (
          <article key={k.label} className="panel stats-card">
            <div className="small muted">{k.label}</div>
            <div className="stats-card__val">{k.value}</div>
            <div className="small muted">{k.sub}</div>
          </article>
        ))}
      </div>

      <article className="panel stats-chart-panel">
        <div className="admin-row__head" style={{ marginBottom: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Doanh thu &amp; số đơn theo ngày</h2>
            <p className="small muted" style={{ margin: '2px 0 0' }}>
              Tính trên các đơn chưa hủy ({days} ngày qua). Di chuột vào cột để xem chi tiết từng ngày.
            </p>
          </div>
          <span className="small muted">Đơn vị: VNĐ</span>
        </div>

        <svg
          className="stats-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Biểu đồ doanh thu ${days} ngày gần nhất`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = pad.t + plotH * (1 - ratio);
            const val = Math.round(maxRev * ratio);
            return (
              <g key={ratio}>
                <line x1={pad.l} y1={y} x2={W - pad.r} y2={y} stroke="#d9d1c5" strokeDasharray={ratio === 0 ? undefined : '3 3'} />
                <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#68645e">
                  {val >= 1000000 ? `${(val / 1000000).toFixed(1)}tr` : val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}đ`}
                </text>
              </g>
            );
          })}

          {daily.map((d, i) => {
            const x = pad.l + i * slotW + (slotW - barW) / 2;
            const h = maxRev > 0 ? Math.max(d.revenue > 0 ? 3 : 0, (d.revenue / maxRev) * plotH) : 0;
            const y = pad.t + plotH - h;
            return (
              <g key={d.date}>
                {h > 0 && <rect x={x} y={y} width={barW} height={h} rx="2" fill="#762f3d" />}
                <rect x={pad.l + i * slotW} y={pad.t} width={slotW} height={plotH} fill="transparent">
                  <title>{`${shortDay(d.date)} (${d.date}): ${d.orders} đơn · ${formatMoney(d.revenue)}`}</title>
                </rect>
              </g>
            );
          })}

          {xTickIndices.map((idx) => {
            const d = daily[idx];
            if (!d) return null;
            const cx = pad.l + idx * slotW + slotW / 2;
            return (
              <text key={d.date} x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#68645e">
                {shortDay(d.date)}
              </text>
            );
          })}
        </svg>

        {maxRev === 0 && (
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Chưa có đơn hàng phát sinh doanh thu trong {days} ngày gần nhất.
          </p>
        )}
      </article>

      <div className="stats-panels">
        <article className="panel stats-panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Cơ cấu đơn hàng &amp; kho sách</h2>
          <RatioBar
            title={`Trạng thái đơn (${days} ngày)`}
            total={orders.total}
            segments={[
              { label: 'Hoàn tất', value: orders.completed, cls: 'is-olive' },
              { label: 'Đang xử lý', value: orders.active, cls: 'is-burgundy' },
              ...(returnedOrders > 0 ? [{ label: 'Đã trả', value: returnedOrders, cls: 'is-muted' }] : []),
              { label: 'Đã hủy', value: orders.cancelled, cls: 'is-sand' },
            ]}
          />
          <RatioBar
            title="Tình trạng kho sách (hiện tại)"
            total={inventory.total}
            segments={[
              { label: 'Còn hàng', value: inventory.available, cls: 'is-olive' },
              { label: 'Đã bán', value: inventory.sold, cls: 'is-burgundy' },
              { label: 'Đang ẩn', value: inventory.hidden, cls: 'is-sand' },
            ]}
          />
        </article>

        <article className="panel stats-panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Vận hành cần xử lý</h2>
          <ul className="stats-ops">
            <li>
              <div>
                <strong>Thu mua sách cũ</strong>
                <div className="small muted">{operations.buybacksPending} đang mở / {operations.buybacksTotal} tổng yêu cầu</div>
              </div>
              <button type="button" className="btn btn--small" onClick={() => onNavigateTab('thu-mua')}>Xem</button>
            </li>
            <li>
              <div>
                <strong>Bài viết cộng đồng</strong>
                <div className="small muted">{operations.postsPending} chờ duyệt / {operations.postsTotal} tổng bài</div>
              </div>
              <button type="button" className="btn btn--small" onClick={() => onNavigateTab('cong-dong')}>Xem</button>
            </li>
            <li>
              <div>
                <strong>Tin nhắn liên hệ</strong>
                <div className="small muted">{operations.contactsNew} tin nhắn mới chưa xử lý</div>
              </div>
              <button type="button" className="btn btn--small" onClick={() => onNavigateTab('lien-he')}>Xem</button>
            </li>
          </ul>
        </article>
      </div>
    </div>
  );
}
function AdminsTab({ items, currentUserId, onReload, setError }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/admins', { method: 'POST', body: { email: trimmed } });
      setEmail('');
      onReload();
    } catch (err) {
      setError(err.message || 'Không thể thêm quản trị viên.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (admin) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/admins/${encodeURIComponent(admin.id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Không thể gỡ quyền quản trị.');
      onReload();
    } catch (err) {
      setError(err.message || 'Không thể gỡ quyền quản trị.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel" style={{ display: 'grid', gap: '16px' }}>
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Nhập email tài khoản cần cấp quyền..."
          required
          style={{ flex: '1 1 260px', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '6px' }}
        />
        <button type="submit" className="btn btn--primary btn--small" disabled={busy}>
          {busy ? 'Đang xử lý...' : 'Thêm quản trị viên'}
        </button>
      </form>
      <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
        Khi gỡ quyền, tài khoản vẫn là độc giả bình thường và giữ nguyên đơn hàng, Điểm Xanh.
      </p>
      <div className="table-wrap">
        <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '10px 8px' }}>Tên</th>
              <th style={{ textAlign: 'left', padding: '10px 8px' }}>Email</th>
              <th style={{ textAlign: 'right', padding: '10px 8px' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td style={{ padding: '10px 8px' }}>{a.name || '—'}</td>
                <td style={{ padding: '10px 8px' }}>{a.email}</td>
                <td style={{ textAlign: 'right', padding: '10px 8px' }}>
                  {a.id === currentUserId ? (
                    <span className="muted">Bạn</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--small"
                      disabled={busy}
                      onClick={() => handleRemove(a)}
                    >
                      Gỡ quyền
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SettingsTab({ setError }) {
  const [liveLogo, setLiveLogo] = useState(() => getLogoUrl());
  const [src, setSrc] = useState('');
  const [crop, setCrop] = useState({ unit: '%', x: 5, y: 20, width: 90, height: 60 });
  const [completedCrop, setCompletedCrop] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const imgRef = useRef(null);

  useEffect(() => subscribeLogo(setLiveLogo), []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    const reader = new FileReader();
    reader.onload = () => setSrc(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const getCroppedBlob = async () => {
    const image = imgRef.current;
    if (!image || !completedCrop?.width || !completedCrop?.height) return null;
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    const canvas = document.createElement('canvas');
    const targetH = 168;
    const ratio = completedCrop.width / completedCrop.height;
    canvas.width = Math.round(targetH * ratio);
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(
      image,
      completedCrop.x * scaleX,
      completedCrop.y * scaleY,
      completedCrop.width * scaleX,
      completedCrop.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  };

  const handleConfirm = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const blob = await getCroppedBlob();
      if (!blob) {
        setError('Vui lòng chọn vùng cắt ảnh trước khi chốt.');
        return;
      }
      const file = new File([blob], 'site-logo.png', { type: 'image/png' });
      const uploaded = await uploadImages([file], { scope: 'books' });
      const url = uploaded?.urls?.[0];
      if (!url) throw new Error('Tải ảnh logo thất bại.');
      const res = await api('/api/admin/settings/logo', { method: 'PUT', body: { logoUrl: url } });
      setLogoUrl(res?.logoUrl || url);
      setSrc('');
      setNotice('Đã cập nhật logo trên thanh tiêu đề.');
    } catch (err) {
      setError(err.message || 'Không thể cập nhật logo.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/api/admin/settings/logo', { method: 'PUT', body: { logoUrl: '' } });
      setLogoUrl('');
      setSrc('');
      setNotice('Đã hoàn tác về logo mặc định.');
    } catch (err) {
      setError(err.message || 'Không thể hoàn tác logo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel" style={{ display: 'grid', gap: '16px' }}>
      <div>
        <h2 style={{ margin: '0 0 6px', fontSize: '1.1rem' }}>Logo thanh tiêu đề (Header)</h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Kích thước hiển thị chuẩn trên header: cao 42px, rộng tối đa 170px (tỉ lệ ~170:42).
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ padding: '10px 16px', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--cream)' }}>
          <img
            src={liveLogo || DEFAULT_LOGO_URL}
            alt="Logo hiện tại"
            style={{ height: '42px', width: 'auto', maxWidth: '170px', objectFit: 'contain', display: 'block' }}
          />
        </div>
        <label className="btn btn--small" style={{ cursor: 'pointer' }}>
          Chọn ảnh mới
          <input type="file" accept="image/*" onChange={handleFileChange} hidden />
        </label>
        {liveLogo && (
          <button type="button" className="btn btn--small" disabled={busy} onClick={handleReset}>
            Hoàn tác về mặc định
          </button>
        )}
      </div>

      {notice && <p style={{ margin: 0, color: 'var(--forest, #2d6a4f)', fontWeight: 500 }}>{notice}</p>}

      {src && (
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={{ maxWidth: '520px' }}>
            <ReactCrop
              crop={crop}
              onChange={(_, percentCrop) => setCrop(percentCrop)}
              onComplete={(c) => setCompletedCrop(c)}
              aspect={170 / 42}
            >
              <img ref={imgRef} src={src} alt="Cắt logo" style={{ maxWidth: '100%', maxHeight: '320px' }} />
            </ReactCrop>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={handleConfirm}>
              {busy ? 'Đang lưu...' : 'Áp dụng'}
            </button>
            <button type="button" className="btn btn--small" disabled={busy} onClick={() => setSrc('')}>
              Hủy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const { user, authReady, openModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab = TABS.some(([k]) => k === rawTab) ? rawTab : 'don-hang';

  const [filters, setFilters] = useState({ 'don-hang': '', 'thu-mua': '', 'danh-gia': '', 'cong-dong': '', 'lien-he': '', 'kho-sach': '' });
  const [statsDays, setStatsDays] = useState(30);
  const [loaded, setLoaded] = useState({ tab: '', items: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const isAdmin = Boolean(authReady && user?.role === 'admin');
  const activeFilter = filters[tab] || '';
  const items = loaded.tab === tab ? loaded.items : [];
  const waitingTab = loading || (!error && loaded.tab !== tab);

  usePollSync(['orders', 'buybacks', 'reviews', 'community', 'books'], () => {
    if (isAdmin && tab !== 'lien-he') setReloadTick((n) => n + 1);
  });

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    const [endpoint, key] = TAB_ENDPOINTS[tab];
    const qs =
      tab === 'thong-ke'
        ? `?days=${statsDays}`
        : activeFilter !== ''
          ? `?status=${encodeURIComponent(activeFilter)}`
          : '';
    setLoading(true);
    setError('');
    api(`${endpoint}${qs}`)
      .then((data) => {
        if (active) setLoaded({ tab, items: key ? (data?.[key] || []) : data });
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Không thể tải dữ liệu quản trị.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isAdmin, tab, activeFilter, statsDays, reloadTick]);

  const handleUpdated = async (key, fn) => {
    setBusyKey(key);
    try {
      const { match, value } = await fn();
      setLoaded((cur) => {
        if (cur.tab !== tab) return cur;
        const next = cur.items.map((x) => (match(x) ? value : x));
        if (activeFilter === '') return { tab: cur.tab, items: next };
        // Giữ item cập nhật khớp bộ lọc hiện tại.
        return {
          tab: cur.tab,
          items: next.filter((x) => (tab === 'don-hang' ? String(x.status) === activeFilter : x.status === activeFilter)),
        };
      });
    } catch (err) {
      setError(err?.message || 'Không thể cập nhật dữ liệu.');
    } finally {
      setBusyKey('');
    }
  };

  if (!authReady) {
    return (
      <section className="section">
        <div className="container">
          <p className="muted">Đang kiểm tra quyền truy cập...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="panel">
            <h1>Quản trị Soil Sách</h1>
            <p>Vui lòng đăng nhập bằng tài khoản Google quản trị để tiếp tục.</p>
            <button type="button" className="btn btn--primary" onClick={() => openModal('login')}>
              Đăng nhập Google
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (user.role !== 'admin') {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="panel">
            <h1>Quản trị Soil Sách</h1>
            <p className="alert" role="alert">Bạn không có quyền truy cập trang quản trị.</p>
            <Link to="/" className="btn btn--primary">Về trang chủ</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <h1>Quản trị Soil Sách</h1>
            <p className="muted">Xử lý đơn hàng, thu mua sách, đánh giá, cộng đồng, liên hệ và kho sách.</p>
          </div>
          <button type="button" className="btn btn--small" disabled={loading} onClick={() => setReloadTick((n) => n + 1)}>
            {loading ? 'Đang tải...' : 'Làm mới'}
          </button>
        </div>

        <div className="profile-tabs" role="tablist" aria-label="Danh mục quản trị">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`profile-tab${tab === key ? ' active' : ''}`}
              onClick={() => setSearchParams({ tab: key })}
            >
              {label}
            </button>
          ))}
        </div>

        {(FILTERS[tab] || []).length > 0 && (
          <div className="admin-filters">
            {FILTERS[tab].map(([val, label]) => (
              <button
                key={val || 'all'}
                type="button"
                className={`btn btn--small${activeFilter === val ? ' btn--primary' : ''}`}
                onClick={() => setFilters((cur) => ({ ...cur, [tab]: val }))}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {error && <p className="alert" role="alert">{error}</p>}

        {tab === 'thong-ke' ? (
          loaded.tab === 'thong-ke' && items ? (
            <StatsTab stats={items} days={statsDays} onChangeDays={setStatsDays} onNavigateTab={(k) => setSearchParams({ tab: k })} />
          ) : waitingTab ? (
            <p className="muted">Đang tải thống kê...</p>
          ) : null
        ) : tab === 'kho-sach' && loaded.tab === tab ? (
          <BooksTab items={items} onReload={() => setReloadTick((n) => n + 1)} setError={setError} />
        ) : tab === 'quan-tri-vien' && loaded.tab === tab ? (
          <AdminsTab items={items} currentUserId={user.id} onReload={() => setReloadTick((n) => n + 1)} setError={setError} />
        ) : tab === 'cai-dat' ? (
          <SettingsTab setError={setError} />
        ) : waitingTab && items.length === 0 ? (
          <p className="muted">Đang tải danh sách...</p>
        ) : items.length === 0 ? (
          <div className="panel"><p className="muted" style={{ margin: 0 }}>Không có mục nào phù hợp bộ lọc hiện tại.</p></div>
        ) : (
          <>
            {tab === 'don-hang' && <OrdersTab items={items} busyKey={busyKey} onUpdated={handleUpdated} setError={setError} />}
            {tab === 'thu-mua' && <BuybacksTab items={items} busyKey={busyKey} onUpdated={handleUpdated} setError={setError} />}
            {tab === 'danh-gia' && <ReviewsTab items={items} busyKey={busyKey} onUpdated={handleUpdated} setError={setError} />}
            {tab === 'cong-dong' && <CommunityTab items={items} busyKey={busyKey} onUpdated={handleUpdated} setError={setError} />}
            {tab === 'lien-he' && <ContactTab items={items} busyKey={busyKey} onUpdated={handleUpdated} setError={setError} />}
          </>
        )}
      </div>
    </section>
  );
}
