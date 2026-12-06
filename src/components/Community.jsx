// Thành phần dùng chung cho Cộng đồng – docs/page-specs.md mục 3.5–3.7.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { bookBySku, searchBooks } from '../lib/books.js';
import {
  LIMITS, OFFICIAL_ID, WRITABLE_TYPES, addComment, commentsOf, contentRuleError, memberById, savePost,
  showsTitleInFeed, timeAgo, toggleCommentLike, togglePostLike, typeLabel, useCommunity, validatePost,
} from '../lib/community.js';
import { formatDate } from '../lib/format.js';
import { Avatar, BookImage, DemoTag, Icon } from './ui.jsx';

export function useToast(ms = 4000) {
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), ms);
    return () => clearTimeout(t);
  }, [toast, ms]);
  const node = toast ? <div className="toast" role="status">{toast}</div> : null;
  return [node, setToast];
}

// Mục 3.5: nút "Chia sẻ liên kết" sao chép đường dẫn bài.
export async function copyPostLink(id, notify) {
  const url = `${window.location.origin}/cong-dong/${id}`;
  try {
    await navigator.clipboard.writeText(url);
    notify('Đã sao chép liên kết bài đăng.');
  } catch {
    notify(`Liên kết bài đăng: ${url}`);
  }
}

function MemberLink({ member, children }) {
  if (!member.username || member.official) return <span>{children}</span>;
  return <Link to={`/u/${member.username}`} className="post__name">{children}</Link>;
}

export function PostAuthor({ post }) {
  const { users } = useAuth();
  const author = memberById(post.authorId, users);
  return (
    <header className="post__head">
      <Avatar user={author} />
      <div style={{ minWidth: 0 }}>
        <div className="post__byline">
          <MemberLink member={author}><strong>{author.displayName}</strong></MemberLink>
          <span className={`role-tag${author.official ? ' role-tag--official' : ''}`}>{author.official ? 'Soil Sách' : 'Thành viên'}</span>
        </div>
        <div className="small muted">
          <time dateTime={post.createdAt} title={formatDate(post.createdAt, true)}>{timeAgo(post.createdAt)}</time>
          {post.updatedAt && ' · đã sửa'}
        </div>
      </div>
    </header>
  );
}

export function TypeTag({ type }) {
  return <span className={`type-tag type-tag--${type}`}>{typeLabel(type)}</span>;
}

export function TaggedBook({ sku }) {
  const book = sku ? bookBySku(sku) : null;
  if (!book) return null;
  return (
    <p className="post__book small">
      <Icon name="book" /> Sách: <Link to={`/book/${book.slug}`}>{book.title}</Link> · {book.sku}
    </p>
  );
}

export function PostImages({ images, title }) {
  if (!images.length) return null;
  return (
    <div className={`post__images${images.length === 1 ? ' post__images--one' : ''}`}>
      {images.slice(0, LIMITS.images).map((label, i) => <BookImage key={i} title="" label={label} className="post__img" />)}
      <span className="sr-only">{title}</span>
    </div>
  );
}

export function HashTags({ tags, onTag }) {
  if (!tags.length) return null;
  return (
    <div className="post__tags">
      {tags.map((t) => (
        <Link key={t} to={`/cong-dong?tag=${encodeURIComponent(t)}`} onClick={() => onTag?.(t)} className="hashtag">{t}</Link>
      ))}
    </div>
  );
}

// Thanh tương tác: thích, bình luận, chia sẻ.
export function PostActions({ post, commentCount, onComment, notify }) {
  const { user, requireLogin } = useAuth();
  const liked = user && post.likedBy.includes(user.id);
  const like = () => requireLogin((u) => togglePostLike(post.id, u.id));
  return (
    <div className="post__actions">
      <span className="small muted">{post.likedBy.length} lượt thích · {commentCount} bình luận</span>
      <div className="post__buttons">
        <button type="button" className={`act-btn${liked ? ' on' : ''}`} aria-pressed={Boolean(liked)} onClick={like}>{liked ? '♥' : '♡'} Thích</button>
        <button type="button" className="act-btn" onClick={onComment}><Icon name="chat" /> Bình luận</button>
        <button type="button" className="act-btn" onClick={() => copyPostLink(post.id, notify)}>Chia sẻ liên kết</button>
      </div>
    </div>
  );
}

// Card bài đăng trong feed (mục 3.5). compact: card rút gọn ở trang chủ.
export function PostCard({ post, notify, compact = false, onTag }) {
  const { comments } = useCommunity();
  const navigate = useNavigate();
  const to = `/cong-dong/${post.id}`;
  const count = commentsOf(comments, post.id).length;
  return (
    <article className={`post${post.pinned ? ' post--pinned' : ''}${compact ? ' post--compact' : ''}`}>
      {post.pinned && !compact && <p className="post__pin small">Bài ghim</p>}
      <PostAuthor post={post} />
      <TypeTag type={post.type} />
      <Link to={to} className="post__link">
        {showsTitleInFeed(post.type) && post.title && <h3 className="post__title">{post.title}</h3>}
        <p className="post__body post__body--clamp">{post.body}</p>
      </Link>
      {!compact && <PostImages images={post.images} title={post.title || post.body.slice(0, 40)} />}
      <TaggedBook sku={post.sku} />
      <HashTags tags={post.tags} onTag={onTag} />
      {compact ? (
        <p className="small muted" style={{ margin: 0 }}>{post.likedBy.length} lượt thích · {count} bình luận · <Link to={to}>Đọc tiếp</Link></p>
      ) : (
        <PostActions post={post} commentCount={count} notify={notify} onComment={() => navigate(`${to}#binh-luan`)} />
      )}
    </article>
  );
}

// ---- Bình luận (mục 3.6) ----
function CommentText({ text }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LIMITS.commentFold;
  return (
    <p className="comment__text">
      {long && !open ? `${text.slice(0, LIMITS.commentFold).trimEnd()}…` : text}
      {long && <> <button type="button" className="link-btn small" onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem thêm'}</button></>}
    </p>
  );
}

function CommentItem({ c, post, onReply }) {
  const { user, users, requireLogin } = useAuth();
  const author = memberById(c.authorId, users);
  const liked = user && c.likedBy.includes(user.id);
  return (
    <div className="comment">
      <Avatar user={author} />
      <div className="comment__main">
        <div className="comment__bubble">
          <div className="post__byline">
            <MemberLink member={author}><strong>{author.displayName}</strong></MemberLink>
            {c.authorId === OFFICIAL_ID && <span className="role-tag role-tag--official">Soil Sách</span>}
            {c.authorId === post.authorId && c.authorId !== OFFICIAL_ID && <span className="role-tag">Tác giả</span>}
          </div>
          <CommentText text={c.text} />
        </div>
        <div className="comment__meta small">
          <time dateTime={c.createdAt} title={formatDate(c.createdAt, true)} className="muted">{timeAgo(c.createdAt)}</time>
          <button type="button" className={`link-btn${liked ? ' on' : ''}`} aria-pressed={Boolean(liked)} onClick={() => requireLogin((u) => toggleCommentLike(c.id, u.id))}>
            {liked ? 'Đã thích' : 'Thích'}{c.likedBy.length ? ` (${c.likedBy.length})` : ''}
          </button>
          <button type="button" className="link-btn" onClick={() => onReply(c)}>Trả lời</button>
        </div>
      </div>
    </div>
  );
}

function CommentBox({ post, replyTo, onCancelReply, onSent, autoFocus }) {
  const { user, requireLogin } = useAuth();
  const { users } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  if (!user) {
    return (
      <div className="comment-box comment-box--guest">
        <button type="button" className="btn" onClick={() => requireLogin()}>Đăng nhập để bình luận</button>
      </div>
    );
  }
  const submit = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return setError('Vui lòng nhập nội dung bình luận.');
    if (t.length > LIMITS.comment) return setError(`Bình luận tối đa ${LIMITS.comment} ký tự.`);
    const rule = contentRuleError(t);
    if (rule) return setError(rule);
    addComment(post.id, user.id, t, replyTo?.id);
    setText('');
    setError('');
    onSent();
    return undefined;
  };
  const replyName = replyTo ? memberById(replyTo.authorId, users).displayName : '';
  return (
    <form className="comment-box" onSubmit={submit} noValidate>
      <Avatar user={user} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {replyTo && (
          <p className="small muted" style={{ margin: '0 0 6px' }}>
            Đang trả lời <strong>{replyName}</strong> · <button type="button" className="link-btn small" onClick={onCancelReply}>Hủy</button>
          </p>
        )}
        <label htmlFor={`cmt-${post.id}`} className="sr-only">Viết bình luận</label>
        <textarea
          id={`cmt-${post.id}`} className="input" rows={2} maxLength={LIMITS.comment} value={text} autoFocus={autoFocus}
          placeholder={replyTo ? 'Viết câu trả lời…' : 'Viết bình luận…'} aria-invalid={Boolean(error)}
          onChange={(e) => { setText(e.target.value); setError(''); }}
        />
        <div className="comment-box__foot">
          <span className="small muted">{text.length}/{LIMITS.comment}</span>
          <button type="submit" className="btn btn--primary btn--small">Gửi</button>
        </div>
        {error && <p className="field__error" role="alert">{error}</p>}
      </div>
    </form>
  );
}

export function CommentSection({ post }) {
  const { comments } = useCommunity();
  const [replyTo, setReplyTo] = useState(null);
  const [focusKey, setFocusKey] = useState(0);
  const list = commentsOf(comments, post.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const roots = list.filter((c) => !c.parentId);
  const reply = (c) => { setReplyTo(c); setFocusKey((k) => k + 1); };
  return (
    <section id="binh-luan" className="comments" aria-label="Bình luận">
      <h2>Bình luận ({list.length})</h2>
      {roots.length === 0 && <p className="muted">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ suy nghĩ.</p>}
      {roots.map((r) => (
        <div key={r.id} className="comment-thread">
          <CommentItem c={r} post={post} onReply={reply} />
          <div className="comment-replies">
            {list.filter((c) => c.parentId === r.id).map((c) => <CommentItem key={c.id} c={c} post={post} onReply={reply} />)}
          </div>
        </div>
      ))}
      <CommentBox key={focusKey} post={post} replyTo={replyTo} autoFocus={focusKey > 0} onCancelReply={() => setReplyTo(null)} onSent={() => setReplyTo(null)} />
    </section>
  );
}

// ---- Viết bài / sửa bài (mục 3.7) ----
function BookPicker({ sku, onChange }) {
  const [q, setQ] = useState('');
  const book = sku ? bookBySku(sku) : null;
  const hits = q.trim() ? searchBooks(q).slice(0, 5) : [];
  if (book) {
    return (
      <div className="picked-book">
        <span><Icon name="book" /> {book.title} · {book.sku}</span>
        <button type="button" className="link-btn small" onClick={() => onChange(null)}>Bỏ gắn</button>
      </div>
    );
  }
  return (
    <div className="book-picker">
      <input id="pc-book" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên sách hoặc mã SOIL" autoComplete="off" />
      {q.trim() && (
        <ul className="book-picker__list" role="listbox" aria-label="Gợi ý sách">
          {hits.length === 0 && <li className="small muted" style={{ padding: '8px 12px' }}>Không tìm thấy sách trong catalogue.</li>}
          {hits.map((b) => (
            <li key={b.sku}>
              <button type="button" role="option" aria-selected="false" onClick={() => { onChange(b.sku); setQ(''); }}>
                <strong>{b.title}</strong> <span className="small muted">· {b.author} · {b.sku}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const emptyDraft = { type: '', title: '', body: '', sku: null, images: [], tags: '' };

export function PostComposer({ post = null, onClose, onSaved }) {
  const { user } = useAuth();
  const [d, setD] = useState(() => (post ? { type: post.type, title: post.title, body: post.body, sku: post.sku, images: post.images, tags: post.tags.join(' ') } : emptyDraft));
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setD((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Bản demo chỉ lưu tên file ảnh (bộ nhớ trình duyệt không đủ chứa ảnh).
  const onFiles = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.some((f) => f.size > LIMITS.imageMB * 1024 * 1024)) return setErrors((x) => ({ ...x, images: `Ảnh vượt quá ${LIMITS.imageMB}MB, vui lòng chọn ảnh nhỏ hơn.` }));
    const next = [...d.images, ...files.map((f) => f.name)];
    if (next.length > LIMITS.images) return setErrors((x) => ({ ...x, images: `Tối đa ${LIMITS.images} ảnh.` }));
    set('images', next);
    return undefined;
  };

  const submit = (e) => {
    e.preventDefault();
    const err = validatePost(d);
    setErrors(err);
    if (Object.keys(err).length) return;
    onSaved(savePost(user.id, d, post?.id));
  };

  return (
    <div className="dialog-backdrop composer-backdrop" onClick={onClose}>
      <form className="dialog composer" role="dialog" aria-modal="true" aria-label={post ? 'Sửa bài' : 'Viết bài'} onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <div className="composer__head">
          <h2 style={{ margin: 0 }}>{post ? 'Sửa bài' : 'Viết bài'}</h2>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}><Icon name="close" /></button>
        </div>

        <fieldset className="seg">
          <legend>Loại bài <span className="req">*</span></legend>
          {WRITABLE_TYPES.map((t) => (
            <label key={t.value} className={d.type === t.value ? 'on' : ''}>
              <input type="radio" name="type" value={t.value} checked={d.type === t.value} onChange={() => set('type', t.value)} />{t.label}
            </label>
          ))}
        </fieldset>
        {errors.type && <p className="field__error" role="alert">{errors.type}</p>}

        <div className={`field${errors.title ? ' field--error' : ''}`}>
          <label htmlFor="pc-title">Tiêu đề {d.type === 'hoi-dap' ? <span className="req">*</span> : <span className="muted">(không bắt buộc)</span>}</label>
          <input id="pc-title" className="input" maxLength={LIMITS.title} value={d.title} onChange={(e) => set('title', e.target.value)} aria-invalid={Boolean(errors.title)} />
          <p className="small muted counter">{d.title.length}/{LIMITS.title}</p>
          {errors.title && <p className="field__error" role="alert">{errors.title}</p>}
        </div>

        <div className={`field${errors.body ? ' field--error' : ''}`}>
          <label htmlFor="pc-body">Nội dung <span className="req">*</span></label>
          <textarea id="pc-body" className="input" rows={6} maxLength={LIMITS.bodyMax} value={d.body} onChange={(e) => set('body', e.target.value)} aria-invalid={Boolean(errors.body)}
            placeholder="Chia sẻ cảm nhận, kệ sách hoặc câu hỏi của bạn. Không ghi số điện thoại, địa chỉ hay liên kết ngoài." />
          <p className="small muted counter">{d.body.trim().length}/{LIMITS.bodyMax.toLocaleString('vi-VN')} (tối thiểu {LIMITS.bodyMin})</p>
          {errors.body && <p className="field__error" role="alert">{errors.body}</p>}
        </div>

        <div className="field">
          <label htmlFor="pc-book">Gắn sách <span className="muted">(không bắt buộc)</span></label>
          <BookPicker sku={d.sku} onChange={(v) => set('sku', v)} />
        </div>

        <div className="field">
          <label>Ảnh <span className="muted">(không bắt buộc, tối đa {LIMITS.images} ảnh, mỗi ảnh tối đa {LIMITS.imageMB}MB)</span></label>
          <div className="composer__photos">
            {d.images.map((name, i) => (
              <div key={i} className="photo-slot filled">
                <div className="img-placeholder"><Icon name="camera" /><span className="img-placeholder__label">{name}</span></div>
                <button type="button" className="photo-slot__x" aria-label={`Xóa ảnh ${i + 1}`} onClick={() => set('images', d.images.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
          </div>
          {d.images.length < LIMITS.images && (
            <div className="cta-row" style={{ margin: '8px 0 0' }}>
              <label className="btn btn--small">
                Chọn ảnh
                <input type="file" accept="image/*" multiple hidden onChange={onFiles} />
              </label>
              <button type="button" className="btn btn--small" onClick={() => set('images', [...d.images, `Ảnh minh họa ${d.images.length + 1}`])}>
                Dùng ảnh minh họa <DemoTag />
              </button>
            </div>
          )}
          {errors.images && <p className="field__error" role="alert">{errors.images}</p>}
        </div>

        <div className={`field${errors.tags ? ' field--error' : ''}`}>
          <label htmlFor="pc-tags">Hashtag <span className="muted">(không bắt buộc, tối đa {LIMITS.tags})</span></label>
          <input id="pc-tags" className="input" value={d.tags} onChange={(e) => set('tags', e.target.value)} placeholder="#camnhan #gocdoc" aria-invalid={Boolean(errors.tags)} />
          {errors.tags && <p className="field__error" role="alert">{errors.tags}</p>}
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn--primary">{post ? 'Lưu thay đổi' : 'Đăng bài'}</button>
        </div>
      </form>
    </div>
  );
}
