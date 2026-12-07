import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PostStatusBadge, TypeTag, isMediaImage } from '../components/Community.jsx';
import { api } from '../lib/api.js';
import { POINT_VALUE, useAuth } from '../lib/auth.jsx';
import { refreshBooks } from '../lib/books.js';
import { BUYBACK_STATUS, deliveryLabel } from '../lib/buyback.js';
import { calcContentPoints, formatDate, formatMoney, formatPoints } from '../lib/format.js';
import { ORDER_STEPS, orderStatusLabel, paymentLabel } from '../lib/orders.js';
import { usePollSync } from '../lib/sync.js';

const TABS = [
  ['don-hang', 'Đơn hàng'],
  ['thu-mua', 'Thu mua'],
  ['danh-gia', 'Đánh giá'],
  ['cong-dong', 'Cộng đồng'],
  ['lien-he', 'Liên hệ'],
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
};

const TAB_ENDPOINTS = {
  'don-hang': ['/api/admin/orders', 'orders'],
  'thu-mua': ['/api/admin/buybacks', 'requests'],
  'danh-gia': ['/api/admin/reviews', 'reviews'],
  'cong-dong': ['/api/admin/community/posts', 'posts'],
  'lien-he': ['/api/admin/contact', 'messages'],
};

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

export default function Admin() {
  const { user, authReady, openModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab = TABS.some(([k]) => k === rawTab) ? rawTab : 'don-hang';

  const [filters, setFilters] = useState({ 'don-hang': '', 'thu-mua': '', 'danh-gia': '', 'cong-dong': '', 'lien-he': '' });
  const [loaded, setLoaded] = useState({ tab: '', items: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const isAdmin = Boolean(authReady && user?.role === 'admin');
  const activeFilter = filters[tab] || '';
  const items = loaded.tab === tab ? loaded.items : [];
  const waitingTab = loading || (!error && loaded.tab !== tab);

  usePollSync(['orders', 'buybacks', 'reviews', 'community'], () => {
    if (isAdmin && tab !== 'lien-he') setReloadTick((n) => n + 1);
  });

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    const [endpoint, key] = TAB_ENDPOINTS[tab];
    const qs = activeFilter !== '' ? `?status=${encodeURIComponent(activeFilter)}` : '';
    setLoading(true);
    setError('');
    api(`${endpoint}${qs}`)
      .then((data) => {
        if (active) setLoaded({ tab, items: data?.[key] || [] });
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Không thể tải dữ liệu quản trị.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isAdmin, tab, activeFilter, reloadTick]);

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
            <p className="muted">Xử lý đơn hàng, thu mua sách, đánh giá, cộng đồng và liên hệ.</p>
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

        <div className="admin-filters">
          {(FILTERS[tab] || []).map(([val, label]) => (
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

        {error && <p className="alert" role="alert">{error}</p>}

        {waitingTab && items.length === 0 ? (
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
