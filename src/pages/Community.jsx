// Trang Cộng đồng (feed) – docs/page-specs.md mục 3.4.
// [TBD: tên trang] – tạm dùng "Cộng đồng" như menu.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PostCard, PostComposer, useToast } from '../components/Community.jsx';
import { Avatar, Icon } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { POST_TYPES, refreshCommunity, useCommunity } from '../lib/community.js';
import { usePollSync } from '../lib/sync.js';

const PAGE = 5;
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

function Sidebar({ popularTags, mentionedBooks, newMembers }) {
  return (
    <aside className="community__side">
      <div className="side-box">
        <h3>Hashtag phổ biến</h3>
        {popularTags.length === 0 ? (
          <p className="small muted">Chưa có hashtag nào.</p>
        ) : (
          <div className="post__tags">
            {popularTags.map(({ tag, count }) => (
              <Link key={tag} to={`/cong-dong?tag=${encodeURIComponent(tag)}`} className="hashtag">
                {tag} <span className="muted">({count})</span>
              </Link>
            ))}
          </div>
        )}
      </div>
      <div className="side-box">
        <h3>Sách được nhắc nhiều nhất</h3>
        {mentionedBooks.length === 0 ? (
          <p className="small muted">Chưa có bài nào gắn sách.</p>
        ) : (
          <ol className="side-list">
            {mentionedBooks.map((b) => (
              <li key={b.sku}>
                <Link to={`/book/${b.slug}`}>{b.title}</Link> <span className="small muted">· {b.count} bài</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="side-box">
        <h3>Thành viên mới</h3>
        {newMembers.length === 0 ? (
          <p className="small muted">Chưa có thành viên mới.</p>
        ) : (
          <ul className="side-list side-list--members">
            {newMembers.map((m) => (
              <li key={m.id}>
                <Avatar user={m} />
                <div style={{ minWidth: 0 }}>
                  <Link to={`/u/${m.username}`}>{m.displayName}</Link>
                  <div className="small muted">@{m.username}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

export default function Community() {
  const { posts, popularTags, mentionedBooks, newMembers, loaded, loading, error } = useCommunity();
  const { user, requireLogin } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const type = params.get('loai') || '';
  const tag = params.get('tag') || '';
  const [input, setInput] = useState(q);
  const [shown, setShown] = useState(PAGE);
  const [composing, setComposing] = useState(false);
  const [toastNode, notify] = useToast();
  const sentinel = useRef(null);

  useEffect(() => setInput(q), [q]);
  useEffect(() => setShown(PAGE), [q, type, tag]);
  useEffect(() => {
    refreshCommunity({ q, loai: type, tag });
  }, [q, type, tag, user?.id]);

  const onSync = useCallback(() => {
    refreshCommunity({ q, loai: type, tag });
  }, [q, type, tag]);
  usePollSync(['community'], onSync);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next);
  };

  // Khi có từ khóa: kết quả mới nhất trước, không ưu tiên bài ghim (mục 3.4).
  const results = q ? [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : posts;
  const visible = results.slice(0, shown);
  const more = results.length > shown;

  // Desktop: tự tải thêm khi cuộn tới cuối feed. Điện thoại/tablet: nút "Xem thêm".
  useEffect(() => {
    if (!more || !sentinel.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && isDesktop()) setShown((s) => s + PAGE);
    }, { rootMargin: '200px' });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, [more, shown]);

  const write = () => requireLogin(() => setComposing(true));
  const filtered = q || type || tag;

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><span>Cộng đồng</span>
      </nav>

      <div className="community__intro">
        <div>
          <h1>Cộng đồng Soil Sách</h1>
          <p className="muted" style={{ margin: 0 }}>Chia sẻ cảm nhận, khoe kệ sách, hỏi đáp về sách và tình trạng sách với những người đọc khác.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={write}>Viết bài</button>
      </div>

      <div className="community__tools">
        <form className="community__search" role="search" onSubmit={(e) => { e.preventDefault(); setParam('q', input.trim()); }}>
          <label htmlFor="cd-search" className="sr-only">Tìm trong Cộng đồng</label>
          <input id="cd-search" className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tìm bài theo tiêu đề, nội dung, hashtag, tên sách" />
          <button type="submit" className="btn btn--primary" aria-label="Tìm"><Icon name="search" /></button>
        </form>
        <div className="chips" role="group" aria-label="Lọc theo loại bài">
          <button type="button" className={`chip${!type ? ' active' : ''}`} aria-pressed={!type} onClick={() => setParam('loai', '')}>Tất cả</button>
          {POST_TYPES.map((t) => (
            <button key={t.value} type="button" className={`chip${type === t.value ? ' active' : ''}`} aria-pressed={type === t.value} onClick={() => setParam('loai', t.value)}>{t.label}</button>
          ))}
        </div>
        {filtered && (
          <p className="small muted" style={{ margin: 0 }} role="status">
            {results.length} bài
            {q && <> cho “{q}”</>}
            {tag && <> · hashtag <span className="hashtag hashtag--on">{tag} <button type="button" aria-label={`Bỏ lọc ${tag}`} onClick={() => setParam('tag', '')}>×</button></span></>}
            {' · '}<button type="button" className="link-btn small" onClick={() => setParams({})}>Xóa bộ lọc</button>
          </p>
        )}
      </div>

      <div className="community">
        <div className="community__feed">
          {error ? (
            <p className="field__error" role="alert">{error}</p>
          ) : !loaded && loading ? (
            <p className="muted">Đang tải bài viết...</p>
          ) : visible.length === 0 ? (
            <div className="empty">
              <div className="img-placeholder"><Icon name="chat" /></div>
              <p className="muted">Chưa có bài đăng nào phù hợp. Thử từ khóa khác hoặc xóa bộ lọc.</p>
            </div>
          ) : visible.map((p) => <PostCard key={p.id} post={p} notify={notify} />)}
          {more && (
            <>
              <div ref={sentinel} aria-hidden="true" />
              <button type="button" className="btn btn--block feed-more" onClick={() => setShown((s) => s + PAGE)}>Xem thêm</button>
            </>
          )}
        </div>
        <Sidebar popularTags={popularTags} mentionedBooks={mentionedBooks} newMembers={newMembers} />
      </div>

      {composing && (
        <PostComposer
          onClose={() => setComposing(false)}
          onSaved={(saved) => {
            setComposing(false);
            if (filtered) setParams({});
            else refreshCommunity();
            window.scrollTo(0, 0);
            notify(
              saved?.status === 'published'
                ? 'Đã đăng bài. Bài của bạn đã hiện trong Cộng đồng.'
                : 'Đã gửi bài đăng. Bài của bạn đang chờ Soil Sách duyệt.'
            );
          }}
        />
      )}
      {toastNode}
    </div>
  );
}
