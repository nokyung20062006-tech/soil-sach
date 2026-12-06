// Cộng đồng: bài đăng và bình luận – nối API D1 + R2 (/api/community/*) & lưu nháp Composer.
import { useSyncExternalStore } from 'react';
import { LIMITS, POST_TYPES, WRITABLE_TYPES, showsTitleInFeed, typeLabel } from '../../shared/constants.js';
import { contentRuleError, parseTags } from '../../shared/rules.js';
import { api } from './api.js';
import { formatDate } from './format.js';

export { LIMITS, POST_TYPES, WRITABLE_TYPES, contentRuleError, parseTags, showsTitleInFeed, typeLabel };

export const OFFICIAL_ID = 'soil-sach';
const DRAFT_KEY = 'soil-sach:community:draft';

let state = {
  posts: [],
  popularTags: [],
  mentionedBooks: [],
  newMembers: [],
  postsById: {},
  loaded: false,
  loading: false,
  error: '',
};

const listeners = new Set();
const setState = (updater) => {
  state = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useCommunity = () => useSyncExternalStore(subscribe, () => state);

const sortFeedPosts = (posts) =>
  [...posts].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));

export const newestPosts = (posts, n) =>
  posts
    .filter((p) => !p.status || p.status === 'published')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, n);

export const postsByAuthor = (posts, authorId) =>
  posts.filter((p) => (p.userId || p.authorId) === authorId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

// "2 giờ trước" trong ngày, sau đó DD/MM/YYYY (mục 3.5).
export function timeAgo(iso, now = Date.now()) {
  const m = Math.floor((now - new Date(iso)) / 60000);
  if (m < 0) return formatDate(iso);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} giờ trước`;
  return formatDate(iso);
}

export function validatePost(d) {
  const err = {};
  if (!d.type) err.type = 'Vui lòng chọn loại bài.';
  const title = (d.title || '').trim();
  if ((d.type === 'hoi-dap' || d.type === 'thong-bao') && !title) {
    err.title = 'Vui lòng nhập tiêu đề bài viết.';
  } else if (title.length > LIMITS.title) {
    err.title = `Tiêu đề tối đa ${LIMITS.title} ký tự.`;
  } else if (title && contentRuleError(title)) {
    err.title = contentRuleError(title);
  }
  const body = (d.body || '').trim();
  if (body.length < LIMITS.bodyMin) err.body = `Nội dung cần ít nhất ${LIMITS.bodyMin} ký tự.`;
  else if (body.length > LIMITS.bodyMax) err.body = `Nội dung tối đa ${LIMITS.bodyMax.toLocaleString('vi-VN')} ký tự.`;
  else if (contentRuleError(`${title} ${body}`)) err.body = contentRuleError(`${title} ${body}`);

  const tags = [...new Set(parseTags(d.tags || ''))];
  if (tags.length > LIMITS.tags || tags.some((t) => !/^#[^\s#]+$/.test(t))) {
    err.tags = 'Tối đa 3 hashtag, mỗi hashtag bắt đầu bằng # và không có dấu cách.';
  }
  if ((d.images || []).length > LIMITS.images) err.images = `Tối đa ${LIMITS.images} ảnh.`;
  return err;
}

// ---- Nháp Composer trong localStorage ----
export function loadCommunityDraft(demoToolsEnabled = false) {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (!raw || typeof raw !== 'object') return null;
    const images = Array.isArray(raw.images)
      ? raw.images.filter(
          (img) => typeof img === 'string' && (img.startsWith('/api/media/') || (demoToolsEnabled && img.startsWith('demo:')))
        )
      : [];
    return {
      type: typeof raw.type === 'string' ? raw.type : '',
      title: typeof raw.title === 'string' ? raw.title : '',
      body: typeof raw.body === 'string' ? raw.body : '',
      sku: typeof raw.sku === 'string' && raw.sku ? raw.sku : null,
      images: images.slice(0, LIMITS.images),
      tags: typeof raw.tags === 'string' ? raw.tags : '',
    };
  } catch {
    return null;
  }
}

export function saveCommunityDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* bỏ qua nếu trình duyệt chặn storage */
  }
}

export function clearCommunityDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* bỏ qua */
  }
}

// ---- API calls ----
let latestFeedSeq = 0;

export async function refreshCommunity({ q = '', loai = '', tag = '', author = '' } = {}) {
  const seq = ++latestFeedSeq;
  setState((cur) => ({ ...cur, loading: true, error: '' }));
  const sp = new URLSearchParams();
  if (q) sp.set('q', q);
  if (loai) sp.set('loai', loai);
  if (tag) sp.set('tag', tag);
  if (author) sp.set('author', author);
  const qs = sp.toString();

  try {
    const data = await api(`/api/community/posts${qs ? `?${qs}` : ''}`);
    if (seq !== latestFeedSeq) return state;
    setState((cur) => ({
      ...cur,
      posts: data.posts || [],
      popularTags: data.popularTags || [],
      mentionedBooks: data.mentionedBooks || [],
      newMembers: data.newMembers || [],
      loaded: true,
      loading: false,
      error: '',
    }));
  } catch (err) {
    if (seq === latestFeedSeq) {
      setState((cur) => ({
        ...cur,
        loaded: true,
        loading: false,
        error: err?.message || 'Không thể tải danh sách bài viết.',
      }));
    }
  }
  return state;
}

export async function fetchPostDetail(postId) {
  const data = await api(`/api/community/posts/${encodeURIComponent(postId)}`);
  setState((cur) => ({
    ...cur,
    posts: cur.posts.some((p) => p.id === postId)
      ? cur.posts.map((p) => (p.id === postId ? data.post : p))
      : cur.posts,
    postsById: {
      ...cur.postsById,
      [postId]: { post: data.post, comments: data.comments || [] },
    },
  }));
  return data;
}

export async function uploadCommunityImage(file) {
  const fd = new FormData();
  fd.append('scope', 'community');
  fd.append('file', file);
  const data = await api('/api/uploads', { method: 'POST', body: fd });
  return data.url;
}

export async function createPost(d) {
  const data = await api('/api/community/posts', {
    method: 'POST',
    body: {
      type: d.type,
      title: (d.title || '').trim(),
      body: (d.body || '').trim(),
      bookSku: d.sku || null,
      images: (d.images || []).slice(0, LIMITS.images),
      tags: [...new Set(parseTags(d.tags || ''))].slice(0, LIMITS.tags),
    },
  });
  const post = data.post;
  setState((cur) => ({
    ...cur,
    posts: sortFeedPosts([post, ...cur.posts.filter((p) => p.id !== post.id)]),
    postsById: { ...cur.postsById, [post.id]: { post, comments: [] } },
  }));
  return post;
}

export async function updatePost(id, d) {
  const data = await api(`/api/community/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      type: d.type,
      title: (d.title || '').trim(),
      body: (d.body || '').trim(),
      bookSku: d.sku || null,
      images: (d.images || []).slice(0, LIMITS.images),
      tags: [...new Set(parseTags(d.tags || ''))].slice(0, LIMITS.tags),
    },
  });
  const post = data.post;
  setState((cur) => ({
    ...cur,
    posts: cur.posts.map((p) => (p.id === id ? post : p)),
    postsById: cur.postsById[id]
      ? { ...cur.postsById, [id]: { ...cur.postsById[id], post } }
      : cur.postsById,
  }));
  return post;
}

export async function deletePost(id) {
  await api(`/api/community/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  setState((cur) => {
    const nextById = { ...cur.postsById };
    delete nextById[id];
    return {
      ...cur,
      posts: cur.posts.filter((p) => p.id !== id),
      postsById: nextById,
    };
  });
}

export async function togglePostLike(id) {
  const data = await api(`/api/community/posts/${encodeURIComponent(id)}/like`, { method: 'POST' });
  setState((cur) => {
    const patch = (p) => (p.id === id ? { ...p, likedByMe: data.liked, likesCount: data.likesCount } : p);
    const detail = cur.postsById[id];
    return {
      ...cur,
      posts: cur.posts.map(patch),
      postsById: detail ? { ...cur.postsById, [id]: { ...detail, post: patch(detail.post) } } : cur.postsById,
    };
  });
  return data;
}

export async function addComment(postId, body, parentId = null) {
  const data = await api(`/api/community/posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    body: { body: body.trim(), parentId },
  });
  setState((cur) => {
    const detail = cur.postsById[postId];
    const patchPost = (p) => (p.id === postId ? { ...p, commentsCount: data.commentsCount } : p);
    return {
      ...cur,
      posts: cur.posts.map(patchPost),
      postsById: detail
        ? {
            ...cur.postsById,
            [postId]: {
              post: patchPost(detail.post),
              comments: [...detail.comments, data.comment],
            },
          }
        : cur.postsById,
    };
  });
  return data.comment;
}

export async function toggleCommentLike(commentId, postId) {
  const data = await api(`/api/community/comments/${encodeURIComponent(commentId)}/like`, { method: 'POST' });
  setState((cur) => {
    const detail = cur.postsById[postId];
    if (!detail) return cur;
    return {
      ...cur,
      postsById: {
        ...cur.postsById,
        [postId]: {
          ...detail,
          comments: detail.comments.map((c) =>
            c.id === commentId ? { ...c, likedByMe: data.liked, likesCount: data.likesCount } : c
          ),
        },
      },
    };
  });
  return data;
}
