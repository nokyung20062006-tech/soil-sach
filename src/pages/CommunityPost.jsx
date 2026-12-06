// Chi tiết bài đăng – docs/page-specs.md mục 3.5 (phần "Chi tiết bài đăng") và 3.6.
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CommentSection, HashTags, PostActions, PostAuthor, PostComposer, TaggedBook, TypeTag, useToast } from '../components/Community.jsx';
import { BookImage, ConfirmDialog, Icon } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { commentsOf, deletePost, useCommunity } from '../lib/community.js';

function Gallery({ images }) {
  const [active, setActive] = useState(0);
  if (!images.length) return null;
  const i = Math.min(active, images.length - 1);
  return (
    <div className="post-gallery">
      <div className="post-gallery__main"><BookImage title="" label={images[i]} /></div>
      {images.length > 1 && (
        <div className="pdp__thumbs">
          {images.map((label, j) => (
            <button key={j} type="button" className={`pdp__thumb${j === i ? ' active' : ''}`} onClick={() => setActive(j)} aria-label={`Xem ảnh ${j + 1}`}>
              <BookImage title="" label={label} />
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
  const { posts, comments } = useCommunity();
  const { user } = useAuth();
  const [toastNode, notify] = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const post = posts.find((p) => p.id === postId);

  useEffect(() => {
    if (hash === '#binh-luan') document.getElementById('binh-luan')?.scrollIntoView();
  }, [hash, postId]);

  if (!post) {
    return (
      <div className="container">
        <div className="empty">
          <div className="img-placeholder"><Icon name="chat" /></div>
          <h1>Không tìm thấy bài đăng</h1>
          <p className="muted">Bài này có thể đã bị xóa.</p>
          <Link className="btn btn--primary" to="/cong-dong">Về Cộng đồng</Link>
        </div>
      </div>
    );
  }

  const mine = user && user.id === post.authorId;
  const count = commentsOf(comments, post.id).length;

  return (
    <div className="container post-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><Link to="/cong-dong">Cộng đồng</Link><span>›</span>
        <span>{post.title || 'Bài đăng'}</span>
      </nav>

      <article className="post post--full">
        <div className="post__top">
          <PostAuthor post={post} />
          {mine && (
            <div className="post__owner">
              <button type="button" className="btn btn--small" onClick={() => setEditing(true)}>Sửa</button>
              <button type="button" className="btn btn--small" onClick={() => setConfirmDelete(true)}>Xóa</button>
            </div>
          )}
        </div>
        <TypeTag type={post.type} />
        {post.title && <h1 className="post__title post__title--full">{post.title}</h1>}
        <div className="post__body">{post.body.split('\n').filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}</div>
        <Gallery images={post.images} />
        <TaggedBook sku={post.sku} />
        <HashTags tags={post.tags} />
        <PostActions post={post} commentCount={count} notify={notify} onComment={() => document.querySelector('#binh-luan textarea, #binh-luan .comment-box button')?.focus()} />
      </article>

      <CommentSection post={post} />

      {editing && <PostComposer post={post} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); notify('Đã lưu thay đổi.'); }} />}
      {confirmDelete && (
        <ConfirmDialog
          title="Xóa bài đăng?"
          message="Bài đăng và toàn bộ bình luận sẽ bị xóa, không khôi phục được."
          confirmLabel="Xóa bài" cancelLabel="Giữ lại"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => { deletePost(post.id, user.id); navigate('/cong-dong'); }}
        />
      )}
      {toastNode}
    </div>
  );
}
