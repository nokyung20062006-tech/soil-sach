// Thành phần dùng chung cho Cộng đồng – docs/page-specs.md mục 3.5–3.7.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { POINTS_LONG_CONTENT, POINTS_WITH_IMAGE, REVIEW_LONG_CHARS } from '../../shared/constants.js';
import { useAuth } from '../lib/auth.jsx';
import { bookBySku, searchBooks, useBooks } from '../lib/books.js';
import {
  LIMITS,
  OFFICIAL_ID,
  POST_TYPES,
  WRITABLE_TYPES,
  addComment,
  clearCommunityDraft,
  contentRuleError,
  createPost,
  loadCommunityDraft,
  saveCommunityDraft,
  showsTitleInFeed,
  timeAgo,
  toggleCommentLike,
  togglePostLike,
  typeLabel,
  updatePost,
  validatePost,
} from '../lib/community.js';
import { formatDate } from '../lib/format.js';
import { uploadImages } from '../lib/upload.js';
import { Avatar, BookImage, DemoTag, Icon } from './ui.jsx';

export const isMediaImage = (val) =>
  typeof val === 'string' &&
  (val.startsWith('/api/media/') || val.startsWith('http://') || val.startsWith('https://'));

export const imageLabel = (val) => (typeof val === 'string' && val.startsWith('demo:') ? 'Ảnh minh họa' : val);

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

export function HiddenNotice({ status }) {
  if (status === 'pending') {
    return (
      <p className="alert alert--info small" role="status" style={{ margin: 0 }}>
        Bài đăng đang chờ Soil Sách duyệt. Chỉ bạn mới nhìn thấy bài này cho đến khi được duyệt.
      </p>
    );
  }
  if (status === 'hidden') {
    return (
      <p className="alert small" role="status" style={{ margin: 0 }}>
        Bài này đã được Soil Sách ẩn vì không phù hợp với quy định cộng đồng.
      </p>
    );
  }
  return null;
}

export function PostStatusBadge({ status, showPublished = false }) {
  if (status === 'pending') return <span className="status-pill">Chờ duyệt</span>;
  if (status === 'hidden') return <span className="badge badge--sold">Đã ẩn</span>;
  if (showPublished && status === 'published') return <span className="badge badge--new">Đang hiện</span>;
  return null;
}

function MemberLink({ member, children }) {
  if (!member?.username || member.isOfficial) return <span>{children}</span>;
  return <Link to={`/u/${member.username}`} className="post__name">{children}</Link>;
}

function resolveAuthor(author, fallbackId, currentUser) {
  const base = author || { id: fallbackId, displayName: 'Thành viên', username: '', avatarUrl: '', isOfficial: false };
  if (currentUser && base.id === currentUser.id) {
    return {
      ...base,
      displayName: currentUser.displayName,
      username: currentUser.username,
      avatarUrl: currentUser.avatar || '',
    };
  }
  return base;
}

export function PostAuthor({ post }) {
  const { user } = useAuth();
  const author = resolveAuthor(post.author, post.userId || post.authorId, user);
  const official = Boolean(author.isOfficial || author.id === OFFICIAL_ID);
  return (
    <header className="post__head">
      <Avatar user={author} />
      <div style={{ minWidth: 0 }}>
        <div className="post__byline">
          <MemberLink member={{ ...author, isOfficial: official }}><strong>{author.displayName}</strong></MemberLink>
          <span className={`role-tag${official ? ' role-tag--official' : ''}`}>{official ? 'Soil Sách' : 'Thành viên'}</span>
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

export function TaggedBook({ sku, book: initialBook = null }) {
  useBooks();
  const book = initialBook || (sku ? bookBySku(sku) : null);
  if (!book) return null;
  return (
    <p className="post__book small">
      <Icon name="book" /> Sách: <Link to={`/book/${book.slug}`}>{book.title}</Link> · {book.sku}
    </p>
  );
}

export function PostImages({ images = [], title }) {
  if (!images.length) return null;
  return (
    <div className={`post__images${images.length === 1 ? ' post__images--one' : ''}`}>
      {images.slice(0, LIMITS.images).map((img, i) =>
        isMediaImage(img) ? (
          <BookImage key={i} src={img} title={title} className="post__img" />
        ) : (
          <BookImage key={i} title="" label={imageLabel(img)} className="post__img" />
        )
      )}
      <span className="sr-only">{title}</span>
    </div>
  );
}

export function HashTags({ tags = [], onTag }) {
  if (!tags.length) return null;
  return (
    <div className="post__tags">
      {tags.map((t) => (
        <Link key={t} to={`/cong-dong?tag=${encodeURIComponent(t)}`} onClick={() => onTag?.(t)} className="hashtag">{t}</Link>
      ))}
    </div>
  );
}

// Thanh tương tác: hữu ích (+5 Điểm Xanh cho tác giả), bình luận, chia sẻ.
export function PostActions({ post, onComment, notify }) {
  const { user, requireLogin } = useAuth();
  const [busy, setBusy] = useState(false);
  const [vote, setVote] = useState(null);
  const authorId = post.userId || post.authorId;
  const isAuthor = Boolean(user && user.id === authorId);

  useEffect(() => {
    setVote(null);
  }, [post.id, user?.id, post.likedByMe, post.likesCount]);

  const liked = Boolean(user && (vote?.liked ?? post.likedByMe));
  const likesCount = vote?.likesCount ?? post.likesCount ?? 0;
  const locked = post.status !== 'published';
  const voteHelpful = () =>
    requireLogin(async (u) => {
      const curUser = u || user;
      if (!curUser || curUser.id === authorId || liked || busy) return;
      setBusy(true);
      try {
        const data = await togglePostLike(post.id);
        setVote({ liked: data.liked, likesCount: data.likesCount });
      } catch (err) {
        notify?.(err?.message || 'Không thể đánh dấu hữu ích.');
      } finally {
        setBusy(false);
      }
    });
  return (
    <div className="post__actions">
      <span className="small muted">{likesCount} lượt hữu ích · {post.commentsCount ?? 0} bình luận</span>
      {!locked && (
        <div className="post__buttons">
          {!isAuthor && (
            <button
              type="button"
              className={`act-btn${liked ? ' on' : ''}`}
              aria-pressed={liked}
              disabled={liked || busy}
              onClick={voteHelpful}
            >
              {liked ? '♥ Đã thấy hữu ích' : '♡ Hữu ích'}
            </button>
          )}
          <button type="button" className="act-btn" onClick={onComment}><Icon name="chat" /> Bình luận</button>
          <button type="button" className="act-btn" onClick={() => copyPostLink(post.id, notify)}>Chia sẻ liên kết</button>
        </div>
      )}
    </div>
  );
}

// Card bài đăng trong feed (mục 3.5). compact: card rút gọn ở trang chủ.
export function PostCard({ post, notify, compact = false, onTag }) {
  const navigate = useNavigate();
  const to = `/cong-dong/${post.id}`;
  const sku = post.bookSku ?? post.sku;
  return (
    <article className={`post${post.pinned ? ' post--pinned' : ''}${compact ? ' post--compact' : ''}`}>
      {post.pinned && !compact && <p className="post__pin small">Bài ghim</p>}
      <PostAuthor post={post} />
      {!compact && <HiddenNotice status={post.status} />}
      <div className="post__byline">
        <TypeTag type={post.type} />
        <PostStatusBadge status={post.status} />
      </div>
      <Link to={to} className="post__link">
        {showsTitleInFeed(post.type) && post.title && <h3 className="post__title">{post.title}</h3>}
        <p className="post__body post__body--clamp">{post.body}</p>
      </Link>
      {!compact && <PostImages images={post.images} title={post.title || post.body.slice(0, 40)} />}
      <TaggedBook sku={sku} book={post.book} />
      <HashTags tags={post.tags} onTag={onTag} />
      {compact ? (
        <p className="small muted" style={{ margin: 0 }}>
          {post.likesCount ?? 0} lượt hữu ích · {post.commentsCount ?? 0} bình luận · <Link to={to}>Đọc tiếp</Link>
        </p>
      ) : (
        <PostActions post={post} notify={notify} onComment={() => navigate(`${to}#binh-luan`)} />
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

function CommentItem({ c, post, onReply, notify, locked = false }) {
  const { user, requireLogin } = useAuth();
  const author = resolveAuthor(c.author, c.userId, user);
  const official = Boolean(author.isOfficial || author.id === OFFICIAL_ID);
  const isPostAuthor = (c.userId || author.id) === (post.userId || post.authorId);
  const liked = Boolean(user && c.likedByMe);
  const likeCount = c.likesCount ?? 0;

  const onLike = () =>
    requireLogin(async () => {
      try {
        await toggleCommentLike(c.id, post.id);
      } catch (err) {
        notify?.(err?.message || 'Không thể thích bình luận.');
      }
    });

  return (
    <div className="comment">
      <Avatar user={author} />
      <div className="comment__main">
        <div className="comment__bubble">
          <div className="post__byline">
            <MemberLink member={{ ...author, isOfficial: official }}><strong>{author.displayName}</strong></MemberLink>
            {official && <span className="role-tag role-tag--official">Soil Sách</span>}
            {isPostAuthor && !official && <span className="role-tag">Tác giả</span>}
          </div>
          <CommentText text={c.body ?? c.text ?? ''} />
        </div>
        <div className="comment__meta small">
          <time dateTime={c.createdAt} title={formatDate(c.createdAt, true)} className="muted">{timeAgo(c.createdAt)}</time>
          {!locked && (
            <>
              <button type="button" className={`link-btn${liked ? ' on' : ''}`} aria-pressed={liked} onClick={onLike}>
                {liked ? 'Đã thích' : 'Thích'}{likeCount ? ` (${likeCount})` : ''}
              </button>
              <button type="button" className="link-btn" onClick={() => onReply(c)}>Trả lời</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CommentBox({ post, replyTo, onCancelReply, onSent, autoFocus }) {
  const { user, requireLogin } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <div className="comment-box comment-box--guest">
        <button type="button" className="btn" onClick={() => requireLogin()}>Đăng nhập để bình luận</button>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return setError('Vui lòng nhập nội dung bình luận.');
    if (t.length > LIMITS.comment) return setError(`Bình luận tối đa ${LIMITS.comment} ký tự.`);
    const rule = contentRuleError(t);
    if (rule) return setError(rule);

    setSubmitting(true);
    try {
      await addComment(post.id, t, replyTo?.id || null);
      setText('');
      setError('');
      onSent();
    } catch (err) {
      setError(err?.fieldErrors?.body || err?.message || 'Không thể gửi bình luận.');
    } finally {
      setSubmitting(false);
    }
    return undefined;
  };

  const replyName = replyTo?.author?.displayName || 'Thành viên';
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
          <button type="submit" className="btn btn--primary btn--small" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi'}
          </button>
        </div>
        {error && <p className="field__error" role="alert">{error}</p>}
      </div>
    </form>
  );
}

export function CommentSection({ post, comments = [], notify }) {
  const [replyTo, setReplyTo] = useState(null);
  const [focusKey, setFocusKey] = useState(0);
  const locked = post.status !== 'published';
  const list = [...comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const roots = list.filter((c) => !c.parentId);
  const reply = (c) => { setReplyTo(c); setFocusKey((k) => k + 1); };
  return (
    <section id="binh-luan" className="comments" aria-label="Bình luận">
      <h2>Bình luận ({list.length})</h2>
      {roots.length === 0 && <p className="muted">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ suy nghĩ.</p>}
      {roots.map((r) => (
        <div key={r.id} className="comment-thread">
          <CommentItem c={r} post={post} onReply={reply} notify={notify} locked={locked} />
          <div className="comment-replies">
            {list.filter((c) => c.parentId === r.id).map((c) => (
              <CommentItem key={c.id} c={c} post={post} onReply={reply} notify={notify} locked={locked} />
            ))}
          </div>
        </div>
      ))}
      {locked ? (
        <p className="small muted" style={{ marginTop: 12 }}>
          {post.status === 'pending'
            ? 'Bài đăng đang chờ duyệt nên tạm khóa bình luận và bình chọn hữu ích.'
            : 'Bài đăng đã bị ẩn nên đã khóa bình luận và bình chọn hữu ích.'}
        </p>
      ) : (
        <CommentBox
          key={focusKey}
          post={post}
          replyTo={replyTo}
          autoFocus={focusKey > 0}
          onCancelReply={() => setReplyTo(null)}
          onSent={() => setReplyTo(null)}
        />
      )}
    </section>
  );
}

// ---- Viết bài / sửa bài (mục 3.7) ----
function BookPicker({ sku, initialBook = null, onChange }) {
  useBooks();
  const [q, setQ] = useState('');
  const book = sku ? (bookBySku(sku) || initialBook) : null;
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
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function PostComposer({ post = null, onClose, onSaved }) {
  const { user, demoToolsEnabled } = useAuth();
  const allowedTypes = user?.role === 'admin' ? POST_TYPES : WRITABLE_TYPES;
  const [d, setD] = useState(() => {
    if (post) {
      return {
        type: post.type,
        title: post.title || '',
        body: post.body || '',
        sku: post.bookSku ?? post.sku ?? null,
        images: post.images || [],
        tags: (post.tags || []).join(' '),
      };
    }
    return loadCommunityDraft(demoToolsEnabled) || emptyDraft;
  });
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => {
    setD((cur) => {
      const next = { ...cur, [k]: v };
      if (!post) saveCommunityDraft(next);
      return next;
    });
    setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));
  };

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const onFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    if (d.images.length + files.length > LIMITS.images) {
      setErrors((x) => ({ ...x, images: `Tối đa ${LIMITS.images} ảnh.` }));
      return;
    }
    setUploading(true);
    setUploadProgress({ done: 0, total: files.length });
    setErrors((x) => ({ ...x, images: undefined, form: undefined }));
    try {
      const { error } = await uploadImages(files, {
        scope: 'community',
        maxBytes: LIMITS.imageMB * 1024 * 1024,
        allowedTypes: ALLOWED_MIME,
        onEach: (url) => {
          setD((cur) => {
            const next = { ...cur, images: [...cur.images, url].slice(0, LIMITS.images) };
            if (!post) saveCommunityDraft(next);
            return next;
          });
        },
        onProgress: (done, total) => setUploadProgress({ done, total }),
      });
      if (error) setErrors((x) => ({ ...x, images: error }));
    } catch (err) {
      setErrors((x) => ({ ...x, images: err?.message || 'Không thể tải ảnh lên. Vui lòng thử lại.' }));
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = validatePost(d);
    setErrors(err);
    if (Object.keys(err).length) return;
    setSaving(true);
    try {
      const saved = post ? await updatePost(post.id, d) : await createPost(d);
      if (!post) clearCommunityDraft();
      onSaved(saved);
    } catch (apiErr) {
      if (apiErr?.fieldErrors) {
        setErrors({ ...apiErr.fieldErrors, form: apiErr.message });
      } else {
        setErrors({ form: apiErr?.message || 'Không thể lưu bài viết. Vui lòng thử lại.' });
      }
    } finally {
      setSaving(false);
    }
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
          {allowedTypes.map((t) => (
            <label key={t.value} className={d.type === t.value ? 'on' : ''}>
              <input type="radio" name="type" value={t.value} checked={d.type === t.value} onChange={() => set('type', t.value)} />{t.label}
            </label>
          ))}
        </fieldset>
        {errors.type && <p className="field__error" role="alert">{errors.type}</p>}

        <div className={`field${errors.title ? ' field--error' : ''}`}>
          <label htmlFor="pc-title">
            Tiêu đề {d.type === 'hoi-dap' || d.type === 'thong-bao' ? <span className="req">*</span> : <span className="muted">(không bắt buộc)</span>}
          </label>
          <input id="pc-title" className="input" maxLength={LIMITS.title} value={d.title} onChange={(e) => set('title', e.target.value)} aria-invalid={Boolean(errors.title)} />
          <p className="small muted counter">{d.title.length}/{LIMITS.title}</p>
          {errors.title && <p className="field__error" role="alert">{errors.title}</p>}
        </div>

        <div className={`field${errors.body ? ' field--error' : ''}`}>
          <label htmlFor="pc-body">Nội dung <span className="req">*</span></label>
          <textarea
            id="pc-body" className="input" rows={6} maxLength={LIMITS.bodyMax} value={d.body}
            onChange={(e) => set('body', e.target.value)} aria-invalid={Boolean(errors.body)}
            placeholder="Chia sẻ cảm nhận, kệ sách hoặc câu hỏi của bạn. Không ghi số điện thoại, địa chỉ hay liên kết ngoài."
          />
          <p className="small muted counter">{d.body.trim().length}/{LIMITS.bodyMax.toLocaleString('vi-VN')} (tối thiểu {LIMITS.bodyMin})</p>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            Bài viết trên {REVIEW_LONG_CHARS} ký tự (+{POINTS_LONG_CONTENT} điểm) và có ảnh (+{POINTS_WITH_IMAGE} điểm) được cộng Điểm Xanh sau khi duyệt (tối đa {POINTS_LONG_CONTENT + POINTS_WITH_IMAGE} điểm, mỗi bài tối đa 1 lần).
          </p>
          {errors.body && <p className="field__error" role="alert">{errors.body}</p>}
        </div>

        <div className="field">
          <label htmlFor="pc-book">Gắn sách <span className="muted">(không bắt buộc)</span></label>
          <BookPicker sku={d.sku} initialBook={post?.book || null} onChange={(v) => set('sku', v)} />
          {errors.bookSku && <p className="field__error" role="alert">{errors.bookSku}</p>}
        </div>

        <div className="field">
          <label>Ảnh <span className="muted">(không bắt buộc, tối đa {LIMITS.images} ảnh, JPG/PNG/WebP tối đa {LIMITS.imageMB}MB)</span></label>
          <div className="composer__photos">
            {d.images.map((img, i) => (
              <div key={i} className="photo-slot filled">
                {isMediaImage(img) ? (
                  <img src={img} alt={`Ảnh ${i + 1}`} className="img-placeholder" style={{ objectFit: 'cover', padding: 0, width: '100%' }} />
                ) : (
                  <div className="img-placeholder"><Icon name="camera" /><span className="img-placeholder__label">{imageLabel(img)}</span></div>
                )}
                <button
                  type="button"
                  className="photo-slot__x"
                  aria-label={`Xóa ảnh ${i + 1}`}
                  disabled={uploading || saving}
                  onClick={() => {
                    setD((cur) => {
                      const next = { ...cur, images: cur.images.filter((_, j) => j !== i) };
                      if (!post) saveCommunityDraft(next);
                      return next;
                    });
                    setErrors((e) => ({ ...e, images: undefined, form: undefined }));
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {d.images.length < LIMITS.images && (
            <div className="cta-row" style={{ margin: '8px 0 0' }}>
              <label className="btn btn--small" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
                {uploading
                  ? (uploadProgress?.total ? `Đang tải ảnh (${uploadProgress.done}/${uploadProgress.total})...` : 'Đang tải ảnh...')
                  : 'Chọn ảnh'}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={uploading || saving} onChange={onFiles} />
              </label>
              {demoToolsEnabled && (
                <button
                  type="button"
                  className="btn btn--small"
                  disabled={uploading || saving}
                  onClick={() => set('images', [...d.images, `demo:minh-hoa-${d.images.length + 1}`])}
                >
                  Dùng ảnh minh họa <DemoTag />
                </button>
              )}
            </div>
          )}
          {errors.images && <p className="field__error" role="alert">{errors.images}</p>}
        </div>

        <div className={`field${errors.tags ? ' field--error' : ''}`}>
          <label htmlFor="pc-tags">Hashtag <span className="muted">(không bắt buộc, tối đa {LIMITS.tags})</span></label>
          <input id="pc-tags" className="input" value={d.tags} onChange={(e) => set('tags', e.target.value)} placeholder="#camnhan #gocdoc" aria-invalid={Boolean(errors.tags)} />
          {errors.tags && <p className="field__error" role="alert">{errors.tags}</p>}
        </div>

        {errors.form && <p className="field__error" role="alert">{errors.form}</p>}

        {post?.status === 'published' && (
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            Lưu ý: Sau khi lưu chỉnh sửa, bài viết sẽ chuyển về trạng thái Chờ duyệt để kiểm duyệt lại.
          </p>
        )}

        <div className="dialog__actions">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>Hủy</button>
          <button type="submit" className="btn btn--primary" disabled={saving || uploading}>
            {saving ? 'Đang lưu...' : post ? 'Lưu thay đổi' : 'Đăng bài'}
          </button>
        </div>
      </form>
    </div>
  );
}
