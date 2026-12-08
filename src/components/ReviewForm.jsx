import { useState } from 'react';
import {
  LIMITS,
  POINTS_HELPFUL_VOTE,
  POINTS_LONG_CONTENT,
  POINTS_WITH_IMAGE,
  REVIEW_LONG_CHARS,
} from '../../shared/constants.js';
import { api } from '../lib/api.js';
import { calcContentPoints } from '../lib/format.js';
import { uploadImages } from '../lib/upload.js';

const MAX_REVIEW_IMAGES = 3;
const MAX_IMAGE_BYTES = LIMITS.imageMB * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export default function ReviewForm({ book, onDone, onCancel }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const addImages = async (files) => {
    const list = [...files].slice(0, Math.max(0, MAX_REVIEW_IMAGES - images.length));
    if (!list.length) return;
    setUploading(true);
    setUploadProgress({ done: 0, total: list.length });
    setErrors((e) => ({ ...e, images: undefined, form: undefined }));
    try {
      const { error } = await uploadImages(list, {
        scope: 'reviews',
        maxBytes: MAX_IMAGE_BYTES,
        allowedTypes: ALLOWED_TYPES,
        onEach: (url) => setImages((prev) => [...prev, url].slice(0, MAX_REVIEW_IMAGES)),
        onProgress: (done, total) => setUploadProgress({ done, total }),
      });
      if (error) setErrors((e) => ({ ...e, images: error }));
    } catch (err) {
      setErrors((e) => ({ ...e, images: err?.message || 'Không thể tải ảnh lên.' }));
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!stars) err.stars = 'Vui lòng chọn số sao.';
    if (text.trim().length < LIMITS.bodyMin) err.text = `Nội dung cần ít nhất ${LIMITS.bodyMin} ký tự.`;
    setErrors(err);
    if (Object.keys(err).length) return;

    setSubmitting(true);
    try {
      const data = await api('/api/reviews', {
        method: 'POST',
        body: {
          bookSku: book.sku,
          rating: stars,
          body: text.trim(),
          images,
        },
      });
      onDone(data?.review);
    } catch (apiErr) {
      const fe = apiErr?.fieldErrors || {};
      setErrors({
        stars: fe.rating,
        text: fe.body,
        images: fe.images,
        form: !fe.rating && !fe.body && !fe.images ? apiErr?.message || 'Không thể gửi đánh giá.' : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="panel" onSubmit={submit} noValidate style={{ maxWidth: 640, marginTop: 16 }}>
      <fieldset className="stars" aria-label="Chọn số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className={n <= stars ? 'on' : ''} aria-label={`${n} sao`} aria-pressed={n === stars} onClick={() => { setStars(n); setErrors({ ...errors, stars: undefined, form: undefined }); }}>★</button>
        ))}
      </fieldset>
      {errors.stars && <p className="field__error" role="alert">{errors.stars}</p>}
      <p className="small muted">Hãy chia sẻ về nội dung sách và cảm nhận khi đọc. Tình trạng từng cuốn đã có phần mô tả riêng.</p>
      <textarea className="input" rows={4} maxLength={LIMITS.bodyMax} value={text} onChange={(e) => { setText(e.target.value); setErrors({ ...errors, text: undefined, form: undefined }); }} aria-label="Nội dung đánh giá" aria-invalid={Boolean(errors.text)} />
      <p className="small muted" style={{ margin: '4px 0 0', textAlign: 'right' }}>
        {text.trim().length}/{LIMITS.bodyMax.toLocaleString('vi-VN')} ký tự (tối thiểu {LIMITS.bodyMin} · trên {REVIEW_LONG_CHARS} ký tự được +{POINTS_LONG_CONTENT} Điểm Xanh)
      </p>
      {errors.text && <p className="field__error" role="alert">{errors.text}</p>}

      <div style={{ marginTop: 12 }}>
        <label className="btn btn--small" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
          {uploading
            ? (uploadProgress?.total ? `Đang tải ảnh (${uploadProgress.done}/${uploadProgress.total})...` : 'Đang tải ảnh...')
            : `Thêm ảnh (${images.length}/${MAX_REVIEW_IMAGES})`}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            disabled={uploading || submitting || images.length >= MAX_REVIEW_IMAGES}
            onChange={(e) => { addImages(e.target.files); e.target.value = ''; }}
          />
        </label>
        <span className="small muted" style={{ marginLeft: 10 }}>
          Tối đa 3 ảnh · JPG/PNG/WebP ≤ {LIMITS.imageMB}MB (+{POINTS_WITH_IMAGE} Điểm Xanh khi có ảnh thật).
        </span>
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          Dự kiến nhận sau khi duyệt: <strong>{calcContentPoints(text, images)} Điểm Xanh</strong> (tối đa {POINTS_LONG_CONTENT + POINTS_WITH_IMAGE} điểm; nhận thêm +{POINTS_HELPFUL_VOTE} điểm cho mỗi lượt Hữu ích).
        </p>
        {images.length > 0 && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            {images.map((src, i) => (
              <div key={src} className="photo-slot filled" style={{ width: 72, height: 72 }}>
                <img src={src} alt={`Ảnh đánh giá ${i + 1}`} className="img-placeholder" style={{ width: 72, height: 72, objectFit: 'cover', padding: 0 }} />
                <button
                  type="button"
                  className="photo-slot__x"
                  aria-label={`Xóa ảnh ${i + 1}`}
                  disabled={uploading || submitting}
                  onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {errors.images && <p className="field__error" role="alert">{errors.images}</p>}
      </div>

      {errors.form && <p className="field__error" role="alert" style={{ marginTop: 10 }}>{errors.form}</p>}

      <div className="cta-row" style={{ marginBottom: 0 }}>
        <button type="submit" className="btn btn--primary" disabled={submitting || uploading}>
          {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>Hủy</button>
      </div>
    </form>
  );
}
