import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BookCard from '../components/BookCard.jsx';
import { PostCard, useToast } from '../components/Community.jsx';
import { Avatar, Icon } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { formatDate } from '../lib/format.js';

// Hồ sơ công khai – docs/page-specs.md mục 4.3.
function formatJoinedMonth(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export default function PublicProfile() {
  const { username } = useParams();
  const { user: authUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState('posts');
  const [toastNode, notify] = useToast();

  const load = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    setNotFound(false);
    try {
      const res = await api(`/api/users/${encodeURIComponent(username)}`);
      setData(res);
    } catch (err) {
      if (err?.status === 404) setNotFound(true);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    setTab('posts');
    load();
  }, [load, authUser?.id]);

  if (loading && !data) {
    return (
      <div className="container">
        <div className="empty">
          <p className="muted">Đang tải hồ sơ thành viên...</p>
        </div>
      </div>
    );
  }

  if (notFound || !data?.user) {
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="user" /></div>
          <h1>Không tìm thấy thành viên</h1>
          <p className="muted">Hồ sơ @{username} không tồn tại hoặc đã đổi tên đăng nhập.</p>
          <div className="cta-row" style={{ justifyContent: 'center' }}>
            <Link className="btn btn--primary" to="/cong-dong">Về Cộng đồng</Link>
            <Link className="btn" to="/">Về trang chủ</Link>
          </div>
        </div>
      </div>
    );
  }

  const profile = data.user;
  const posts = data.posts || [];
  const reviews = data.reviews || [];
  const shelf = data.shelf;
  const joinedLabel = formatJoinedMonth(profile.joinedAt);

  return (
    <div className="container" style={{ maxWidth: 960 }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><Link to="/cong-dong">Cộng đồng</Link><span>›</span><span>@{profile.username}</span>
      </nav>

      <header className="panel profile-head">
        <div className="profile-head__main">
          <Avatar user={{ displayName: profile.displayName, avatarUrl: profile.avatarUrl }} large />
          <div className="profile-head__info">
            <div className="profile-head__title">
              <h1>{profile.displayName}</h1>
              {profile.isOfficial && <span className="role-tag role-tag--official">Soil Sách</span>}
              {profile.hasCompletedOrder && <span className="badge badge--new">Đã mua tại Soil Sách</span>}
            </div>
            <div className="small muted">
              @{profile.username}
              {joinedLabel && <> · Thành viên từ {joinedLabel}</>}
            </div>
            {profile.bio && <p className="profile-head__bio">{profile.bio}</p>}
            {Array.isArray(profile.favCategories) && profile.favCategories.length > 0 && (
              <div className="post__tags" style={{ marginTop: 10 }}>
                {profile.favCategories.map((cat) => (
                  <span key={cat} className="type-tag">{cat}</span>
                ))}
              </div>
            )}
          </div>
          {authUser?.id === profile.id && (
            <Link to="/tai-khoan/ho-so" className="btn btn--small">Chỉnh sửa hồ sơ</Link>
          )}
        </div>

        <dl className="profile-stats">
          <div>
            <dt>Đánh giá đã duyệt</dt>
            <dd>{profile.stats?.reviewCount ?? 0}</dd>
          </div>
          <div>
            <dt>Bài đăng</dt>
            <dd>{profile.stats?.postCount ?? 0}</dd>
          </div>
          <div>
            <dt>Cuốn đã mua tại Soil Sách</dt>
            <dd>{profile.stats?.purchasedBooksCount ?? 0}</dd>
          </div>
        </dl>
      </header>

      <div className="profile-tabs" role="tablist" aria-label="Hoạt động của thành viên">
        <button type="button" role="tab" aria-selected={tab === 'posts'} className={`profile-tab${tab === 'posts' ? ' active' : ''}`} onClick={() => setTab('posts')}>
          Bài đăng ({posts.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'reviews'} className={`profile-tab${tab === 'reviews' ? ' active' : ''}`} onClick={() => setTab('reviews')}>
          Đánh giá ({reviews.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'shelf'} className={`profile-tab${tab === 'shelf' ? ' active' : ''}`} onClick={() => setTab('shelf')}>
          Kệ sách {Array.isArray(shelf) ? `(${shelf.length})` : ''}
        </button>
      </div>

      {tab === 'posts' && (
        <section role="tabpanel" className="profile-panel">
          {posts.length === 0 ? (
            <p className="muted">Thành viên này chưa có bài đăng nào.</p>
          ) : (
            <div className="community__feed">
              {posts.map((p) => <PostCard key={p.id} post={p} notify={notify} />)}
            </div>
          )}
        </section>
      )}

      {tab === 'reviews' && (
        <section role="tabpanel" className="profile-panel">
          {reviews.length === 0 ? (
            <p className="muted">Chưa có đánh giá nào.</p>
          ) : (
            <div className="profile-reviews">
              {reviews.map((r) => (
                <article key={r.id} className="panel" style={{ margin: 0 }}>
                  <div className="section-head" style={{ marginBottom: 8 }}>
                    <div>
                      <Link to={`/book/${r.bookSlug}`} style={{ fontWeight: 600 }}>{r.bookTitle}</Link>
                      <span className="small muted"> · {r.bookAuthor}</span>
                      {r.verifiedBuyer && <span className="badge badge--new" style={{ marginLeft: 8 }}>Đã mua tại Soil Sách</span>}
                    </div>
                    <span className="small muted">
                      {r.rating}/5 ★ · {formatDate(r.reviewedAt || r.createdAt)}
                      {r.helpfulCount > 0 && ` · ${r.helpfulCount} lượt hữu ích`}
                    </span>
                  </div>
                  {r.body && <p style={{ margin: '0 0 10px' }}>{r.body}</p>}
                  {Array.isArray(r.images) && r.images.length > 0 && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                      {r.images.map((src, i) => (
                        <img key={src} src={src} alt={`Ảnh đánh giá ${i + 1}`} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 6 }} />
                      ))}
                    </div>
                  )}
                  <Link to={`/book/${r.bookSlug}`} className="btn btn--small">Xem sách</Link>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'shelf' && (
        <section role="tabpanel" className="profile-panel">
          {shelf === null ? (
            <p className="muted">Kệ sách đang để riêng tư.</p>
          ) : shelf.length === 0 ? (
            <p className="muted">Kệ sách chưa có cuốn nào.</p>
          ) : (
            <div className="book-grid book-grid--3">
              {shelf.map((b) => <BookCard key={b.sku} book={b} />)}
            </div>
          )}
        </section>
      )}

      {toastNode}
    </div>
  );
}
