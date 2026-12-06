// Cộng đồng: bài đăng và bình luận – docs/page-specs.md mục 3.
// Dữ liệu demo lưu trong localStorage. Lần đầu mở trang sẽ nạp 5 bài mẫu theo mục 3.9.
import { useSyncExternalStore } from 'react';
import { bookBySku } from './books.js';
import { CONDITIONS } from './constants.js';
import { formatDate, normalize } from './format.js';

const KEY = 'soil-sach:community';

export const POST_TYPES = [
  { value: 'cam-nhan', label: 'Cảm nhận' },
  { value: 'hoi-dap', label: 'Hỏi đáp' },
  { value: 'ke-sach', label: 'Kệ sách' },
  { value: 'thong-bao', label: 'Thông báo' }, // chỉ Soil Sách đăng
];
export const WRITABLE_TYPES = POST_TYPES.filter((t) => t.value !== 'thong-bao');
export const typeLabel = (v) => POST_TYPES.find((t) => t.value === v)?.label || v;
// Mục 3.5: tiêu đề chỉ hiện trong feed với Hỏi đáp và Thông báo.
export const showsTitleInFeed = (type) => type === 'hoi-dap' || type === 'thong-bao';

export const LIMITS = { title: 120, bodyMin: 20, bodyMax: 2000, images: 4, imageMB: 5, tags: 3, comment: 500, commentFold: 300 };

// Thành viên mẫu (mục 3.9) – tên demo, không phải người thật.
// id "demo-minhanh" trùng tài khoản demo của nút Google/Facebook (src/lib/auth.jsx).
export const OFFICIAL_ID = 'soil-sach';
export const SEED_MEMBERS = [
  { id: OFFICIAL_ID, displayName: 'Soil Sách', username: 'soilsach', avatar: '/logo-mark.png', official: true, joinedAt: '2026-03-01T00:00:00.000Z' },
  { id: 'demo-minhanh', displayName: 'Minh Anh', username: 'minhanh', joinedAt: '2026-03-01T00:00:00.000Z' },
  { id: 'demo-ngocdiep', displayName: 'Hồ Ngọc Diệp', username: 'ngocdiep', joinedAt: '2026-11-20T00:00:00.000Z' },
  { id: 'demo-baongoc', displayName: 'Trần Bảo Ngọc', username: 'baongoc', joinedAt: '2026-12-01T00:00:00.000Z' },
];
// Tài khoản demo (MA) không có sẵn lượt thích nào, để lần bấm "Thích" đầu tiên có tác dụng.
const [SS, MA, ND, BN] = SEED_MEMBERS.map((m) => m.id);

// Tài khoản đã đăng ký (auth) được ưu tiên để tên/ảnh cập nhật theo hồ sơ.
export function memberById(id, users = []) {
  const u = users.find((x) => x.id === id);
  const seed = SEED_MEMBERS.find((m) => m.id === id);
  if (u) return { ...seed, ...u, official: false };
  return seed || { id, displayName: 'Thành viên', username: '' };
}

const conditionAnswer = () =>
  `Chào bạn! Soil Sách chấm tình trạng theo 4 mức: ${CONDITIONS.map((c) => `${c.name} ${c.icon} (${c.meaning.toLowerCase()})`).join(', ')}. ` +
  'Mỗi cuốn còn có bảng kiểm và ghi chú lỗi riêng ở trang chi tiết sách, bạn xem kỹ trước khi đặt nhé.';

const seed = () => {
  const post = (p) => ({ title: '', sku: null, images: [], tags: [], pinned: false, likedBy: [], updatedAt: null, ...p });
  const c = (id, postId, authorId, createdAt, text, parentId = null, likedBy = []) => ({ id, postId, authorId, createdAt, text, parentId, likedBy });
  return {
    posts: [
      post({
        id: 'p1', type: 'thong-bao', authorId: SS, pinned: true, createdAt: '2026-12-04T09:00:00+07:00',
        title: 'Soil Sách lên kệ 15 cuốn đầu tiên',
        body: 'Chào cả nhà! Soil Sách vừa lên kệ 15 cuốn sách cũ đầu tiên, trải đều 6 thể loại: Tình cảm, Văn học kinh điển, Giả tưởng, Văn học Việt Nam, Thiếu nhi và Kỹ năng sống. Mỗi cuốn chỉ có một bản, có ảnh và ghi chú tình trạng riêng.\n\nNếu nhà bạn có sách đã đọc xong, bạn có thể gửi bán lại cho Soil Sách ở mục "Bán lại sách cũ": điền thông tin, chụp ảnh sách, Soil Sách kiểm tra rồi báo giá bằng Điểm Xanh để bạn đổi lấy cuốn tiếp theo.',
        tags: ['#thongbao', '#banlaisach'], likedBy: [ND, BN],
      }),
      post({
        id: 'p2', type: 'cam-nhan', authorId: MA, sku: 'SOIL-001', createdAt: '2026-12-05T20:15:00+07:00',
        body: 'Cuối tuần rồi mình đọc lại Kiêu hãnh và định kiến sau gần mười năm. Hồi đi học mình chỉ để ý chuyện tình của Elizabeth và Darcy, lần này lại thích cách Elizabeth tự nhận ra mình cũng có định kiến và dám thay đổi suy nghĩ. Darcy cũng vậy, cả hai đều phải bớt tin vào ấn tượng đầu tiên của mình. Đọc lúc lớn hơn thấy truyện hóm hỉnh và tinh tế hơn mình nhớ.\n\nCó ai cũng từng đọc lại một cuốn và thấy khác hẳn lần đầu không?',
        images: ['Ảnh minh họa 1', 'Ảnh minh họa 2'], tags: ['#camnhan', '#vanhockinhdien', '#doclai'], likedBy: [ND, BN],
      }),
      post({
        id: 'p3', type: 'hoi-dap', authorId: BN, createdAt: '2026-12-05T10:30:00+07:00',
        title: 'Sách tình trạng Tốt và Khá khác nhau ở đâu?',
        body: 'Mình mới mua sách cũ lần đầu nên hơi phân vân. Trên trang thấy ghi tình trạng Tốt và Khá, hai mức này khác nhau thế nào? Sách Khá thì còn đọc thoải mái không mọi người?',
        tags: ['#hoidap', '#tinhtrangsach'], likedBy: [ND],
      }),
      post({
        id: 'p4', type: 'ke-sach', authorId: ND, createdAt: '2026-12-03T16:00:00+07:00',
        body: 'Góc đọc cuối tuần của mình: một kệ gỗ nhỏ cạnh cửa sổ với 6 cuốn đang đọc dở và chờ đọc. Sáng chủ nhật pha ấm trà, đọc vài chương là thấy cả tuần nhẹ hẳn. Mọi người khoe góc đọc của mình với nhé!',
        images: ['Ảnh kệ sách'], tags: ['#kesach', '#gocdoc'], likedBy: [BN],
      }),
      post({
        id: 'p5', type: 'cam-nhan', authorId: BN, sku: 'SOIL-014', createdAt: '2026-12-05T08:00:00+07:00',
        body: 'Mình vừa đọc xong Dám bị ghét. Sách viết dạng đối thoại giữa một triết gia và một chàng trai trẻ nên đọc khá nhanh, nhưng có nhiều ý mình phải dừng lại nghĩ, nhất là chuyện tách bạch việc của mình với việc của người khác. Có chỗ mình chưa đồng ý hẳn nên rất muốn nghe thêm ý kiến.\n\nAi muốn đọc cùng rồi trao đổi trong Cộng đồng thì để lại bình luận nhé!',
        tags: ['#camnhan', '#doccung', '#kynangsong'], likedBy: [ND],
      }),
    ],
    comments: [
      c('c1', 'p1', ND, '2026-12-04T10:12:00+07:00', 'Chúc mừng Soil Sách! Mình đang dọn kệ, chắc sẽ gửi vài cuốn bán lại.', null, [SS]),
      c('c2', 'p1', BN, '2026-12-04T11:40:00+07:00', 'Mong sắp tới có thêm sách thiếu nhi để mình mua cho em.'),
      c('c3', 'p1', SS, '2026-12-04T13:05:00+07:00', 'Cảm ơn bạn đã ghé! Sách mới lên kệ có nhãn "Mới lên kệ" trong mục Tất cả sách, bạn ghé xem thường xuyên nhé.', 'c2', [BN]),
      c('c4', 'p2', ND, '2026-12-05T21:02:00+07:00', 'Mình cũng thích nhất đoạn Elizabeth đọc lại lá thư và nhận ra mình đã hiểu sai. Lần nào đọc lại cũng thấy đoạn đó hay.', null, [BN]),
      c('c5', 'p2', MA, '2026-12-05T21:20:00+07:00', 'Đúng rồi, tới đoạn đó mình đọc chậm hẳn lại!', 'c4'),
      c('c6', 'p2', BN, '2026-12-05T22:45:00+07:00', 'Đọc bài này xong muốn đọc lại ngay.'),
      c('c7', 'p3', SS, '2026-12-05T11:15:00+07:00', conditionAnswer(), null, [BN]),
      c('c8', 'p4', BN, '2026-12-03T18:30:00+07:00', 'Kệ đẹp quá!'),
      c('c9', 'p5', MA, '2026-12-05T08:40:00+07:00', 'Mình tham gia! Mình đọc nửa cuốn rồi bỏ dở, đây là dịp để đọc tiếp.'),
      c('c10', 'p5', BN, '2026-12-05T09:05:00+07:00', 'Tuyệt quá, mỗi tuần mình đọc một phần rồi lên đây chia sẻ nhé.', 'c9', [ND]),
      c('c11', 'p5', ND, '2026-12-05T09:30:00+07:00', 'Mình cũng thấy ý "việc của ai người nấy lo" nghe đơn giản mà làm khó ghê.'),
      c('c12', 'p5', SS, '2026-12-05T10:00:00+07:00', 'Cảm ơn bạn đã chia sẻ! Đọc xong bạn có thể viết đánh giá ở trang chi tiết sách để người đọc sau tham khảo.'),
    ],
  };
};

// ---- Kho dữ liệu nhỏ, dùng chung cho mọi trang qua useCommunity() ----
const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && Array.isArray(v.posts) && Array.isArray(v.comments)) return v;
  } catch { /* dùng dữ liệu mẫu */ }
  return seed();
};
let state = load();
const listeners = new Set();
const commit = (next) => {
  state = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useCommunity = () => useSyncExternalStore(subscribe, () => state);

const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const toggleIn = (arr, id) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

// ---- Đọc ----
// Feed: bài ghim lên đầu, còn lại mới nhất trước.
export const sortFeed = (posts) => [...posts].sort((a, b) => (b.pinned - a.pinned) || b.createdAt.localeCompare(a.createdAt));
export const newestPosts = (posts, n) => [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, n);
export const postsByAuthor = (posts, authorId) => posts.filter((p) => p.authorId === authorId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export const commentsOf = (comments, postId) => comments.filter((c) => c.postId === postId);

// Mục 3.4: tìm trong tiêu đề, nội dung, hashtag và tên sách gắn kèm, không phân biệt dấu.
// [TBD: có tìm trong bình luận không. Đề xuất: không, để demo đơn giản.] → chưa tìm trong bình luận.
export function filterPosts(posts, { q = '', type = '', tag = '' }) {
  const query = normalize(q);
  return posts.filter((p) => {
    if (type && p.type !== type) return false;
    if (tag && !p.tags.includes(tag)) return false;
    if (!query) return true;
    const book = p.sku ? bookBySku(p.sku) : null;
    return [p.title, p.body, p.tags.join(' '), book?.title, p.sku].some((f) => normalize(f).includes(query));
  });
}

export function popularTags(posts, n = 8) {
  const count = new Map();
  posts.forEach((p) => p.tags.forEach((t) => count.set(t, (count.get(t) || 0) + 1)));
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

export function mentionedBooks(posts, n = 5) {
  const count = new Map();
  posts.forEach((p) => p.sku && count.set(p.sku, (count.get(p.sku) || 0) + 1));
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, n).map(([sku, k]) => ({ book: bookBySku(sku), count: k })).filter((x) => x.book);
}

// "2 giờ trước" trong ngày, sau đó DD/MM/YYYY (mục 3.5).
export function timeAgo(iso, now = Date.now()) {
  const m = Math.floor((now - new Date(iso)) / 60000);
  if (m < 0) return formatDate(iso);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} giờ trước`;
  return formatDate(iso);
}

// ---- Kiểm tra nội dung (mục 3.7, 3.8) ----
const PHONE_RE = /(\+84|0)[\s.-]?\d(?:[\s.-]?\d){8}/;
const LINK_RE = /(https?:\/\/|www\.)|\b[a-z0-9-]+\.(com|vn|net|org|io)\b/i;
export const contentRuleError = (text) =>
  (PHONE_RE.test(text) || LINK_RE.test(text) ? 'Theo quy định cộng đồng, nội dung không được chứa số điện thoại hoặc liên kết ngoài.' : '');

export const parseTags = (raw) => raw.split(/[\s,]+/).filter(Boolean).map((t) => t.toLowerCase());

export function validatePost(d) {
  const err = {};
  if (!d.type) err.type = 'Vui lòng chọn loại bài.';
  const title = d.title.trim();
  if (d.type === 'hoi-dap' && !title) err.title = 'Bài Hỏi đáp cần có tiêu đề.';
  else if (title.length > LIMITS.title) err.title = `Tiêu đề tối đa ${LIMITS.title} ký tự.`;
  const body = d.body.trim();
  if (body.length < LIMITS.bodyMin) err.body = `Nội dung cần ít nhất ${LIMITS.bodyMin} ký tự.`;
  else if (body.length > LIMITS.bodyMax) err.body = `Nội dung tối đa ${LIMITS.bodyMax.toLocaleString('vi-VN')} ký tự.`;
  else if (contentRuleError(`${title} ${body}`)) err.body = contentRuleError(`${title} ${body}`);
  const tags = parseTags(d.tags);
  if (tags.length > LIMITS.tags || tags.some((t) => !/^#[^\s#]+$/.test(t))) err.tags = 'Tối đa 3 hashtag, mỗi hashtag bắt đầu bằng # và không có dấu cách.';
  if (d.images.length > LIMITS.images) err.images = `Tối đa ${LIMITS.images} ảnh.`;
  return err;
}

// ---- Ghi ----
// [TBD: có duyệt bài trước khi hiện hay hiện ngay. Đề xuất: hiện ngay, Soil Sách có quyền ẩn] → demo hiện ngay.
export function savePost(authorId, d, existingId = null) {
  const data = {
    type: d.type, title: d.title.trim(), body: d.body.trim(), sku: d.sku || null,
    images: d.images.slice(0, LIMITS.images), tags: [...new Set(parseTags(d.tags))].slice(0, LIMITS.tags),
  };
  if (existingId) {
    commit({ ...state, posts: state.posts.map((p) => (p.id === existingId && p.authorId === authorId ? { ...p, ...data, updatedAt: new Date().toISOString() } : p)) });
    return existingId;
  }
  const id = uid('p');
  commit({ ...state, posts: [...state.posts, { id, authorId, createdAt: new Date().toISOString(), updatedAt: null, pinned: false, likedBy: [], ...data }] });
  return id;
}

export function deletePost(id, authorId) {
  if (!state.posts.some((p) => p.id === id && p.authorId === authorId)) return;
  commit({ posts: state.posts.filter((p) => p.id !== id), comments: state.comments.filter((c) => c.postId !== id) });
}

export const togglePostLike = (id, userId) =>
  commit({ ...state, posts: state.posts.map((p) => (p.id === id ? { ...p, likedBy: toggleIn(p.likedBy, userId) } : p)) });

export const toggleCommentLike = (id, userId) =>
  commit({ ...state, comments: state.comments.map((c) => (c.id === id ? { ...c, likedBy: toggleIn(c.likedBy, userId) } : c)) });

// Mục 3.6: tối đa 2 cấp. Trả lời một trả lời được gộp vào nhánh gốc.
export function addComment(postId, authorId, text, replyTo = null) {
  const parent = replyTo ? state.comments.find((c) => c.id === replyTo) : null;
  const parentId = parent ? parent.parentId || parent.id : null;
  const comment = { id: uid('c'), postId, authorId, text: text.trim(), parentId, createdAt: new Date().toISOString(), likedBy: [] };
  commit({ ...state, comments: [...state.comments, comment] });
  return comment;
}
