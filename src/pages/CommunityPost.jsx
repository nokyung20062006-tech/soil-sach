// Chi tiết bài đăng – docs/page-specs.md mục 3.5 (phần "Chi tiết bài đăng") và 3.6.
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CommentSection,
  HashTags,
  HiddenNotice,
  PostActions,
  PostAuthor,
  PostComposer,
  PostStatusBadge,
  TaggedBook,
  TypeTag,
  imageLabel,
  isMediaImage,
  useToast,
} from '../components/Community.jsx';
import { BookImage, ConfirmDialog, Icon } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { deletePost, fetchPostDetail, useCommunity } from '../lib/community.js';
import { usePollSync } from '../lib/sync.js';

function Gallery({ images = [], title = '' }) {
  const [active, setActive] = useState(0);
  if (!images.length) return null;
  const i = Math.min(active, images.length - 1);
  const renderImg = (img) =>
    isMediaImage(img) ? <BookImage src={img} title={title} /> : <BookImage title="" label={imageLabel(img)} />;

  return (
    <div className="post-gallery">
      <div className="post-gallery__main">{renderImg(images[i])}</div>
      {images.length > 1 && (
        <div className="pdp__thumbs">
          {images.map((img, j) => (
            <button key={j} type="button" className={`pdp__thumb${j === i ? ' active' : ''}`} onClick={() => setActive(j)} aria-label={`Xem ảnh ${j + 1}`}>
              {renderImg(img)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CommunityPost() {
  const { postId } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { posts, postsById } = useCommunity();
  const { user } = useAuth();
  const [toastNode, notify] = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const detail = postsById[postId];
  const post = detail?.post || posts.find((p) => p.id === postId) || null;
  const comments = detail?.comments || [];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    fetchPostDetail(postId)
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [postId, user?.id]);

  const onSync = useCallback(() => {
    fetchPostDetail(postId).catch(() => {});
  }, [postId]);
  usePollSync(['community'], onSync);

  useEffect(() => {
    if (hash === '#binh-luan' && post) document.getElementById('binh-luan')?.scrollIntoView();
  }, [hash, postId, Boolean(post)]);

  if (loading && !post) {
    return (
      <div className="container">
        <div className="empty">
          <p className="muted">Đang tải bài đăng...</p>
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="chat" /></div>
          <h1>Không tìm thấy bài đăng</h1>
          <p className="muted">Bài này có thể đã bị xóa, chưa được duyệt hoặc đang bị ẩn.</p>
          <Link className="btn btn--primary" to="/cong-dong">Về Cộng đồng</Link>
        </div>
      </div>
    );
  }

  const mine = Boolean(user && user.id === (post.userId || post.authorId));
  const canDelete = Boolean(mine || user?.role === 'admin');

  return (
    <div className="container post-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><Link to="/cong-dong">Cộng đồng</Link><span>›</span>
        <span>{post.title || 'Bài đăng'}</span>
      </nav>

      <article className="post post--full">
        <div className="post__top">
          <PostAuthor post={post} />
          {(mine || canDelete) && (
            <div className="post__owner">
              {mine && <button type="button" className="btn btn--small" onClick={() => setEditing(true)}>Sửa</button>}
              {canDelete && <button type="button" className="btn btn--small" onClick={() => setConfirmDelete(true)}>Xóa</button>}
            </div>
          )}
        </div>
        <HiddenNotice status={post.status} />
        <div className="post__byline">
          <TypeTag type={post.type} />
          <PostStatusBadge status={post.status} />
        </div>
        {post.title && <h1 className="post__title post__title--full">{post.title}</h1>}
        <div className="post__body">{post.body.split('\n').filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}</div>
        <Gallery images={post.images} title={post.title || post.body.slice(0, 40)} />
        <TaggedBook sku={post.bookSku ?? post.sku} book={post.book} />
        <HashTags tags={post.tags} />
        <PostActions
          post={post}
          notify={notify}
          onComment={() => document.querySelector('#binh-luan textarea, #binh-luan .comment-box button')?.focus()}
        />
      </article>

      <CommentSection post={post} comments={comments} notify={notify} />

      {editing && <PostComposer post={post} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); notify('Đã lưu thay đổi. Bài viết đang chờ Soil Sách duyệt lại.'); }} />}
      {confirmDelete && (
        <ConfirmDialog
          title="Xóa bài đăng?"
          message="Bài đăng và toàn bộ bình luận sẽ bị xóa, không khôi phục được."
          confirmLabel="Xóa bài" cancelLabel="Giữ lại"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await deletePost(post.id);
              navigate('/cong-dong');
            } catch (err) {
              setConfirmDelete(false);
              notify(err?.message || 'Không thể xóa bài đăng.');
            }
          }}
        />
      )}
      {toastNode}
    </div>
  );
}
