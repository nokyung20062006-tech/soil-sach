import { useState } from 'react';

// Form đánh giá – docs/product.md mục 6. Đánh giá lưu chờ duyệt (bản demo không có trang duyệt).
const KEY = 'soil-sach:reviews';

export function saveReview(review) {
  let all = [];
  try { all = JSON.parse(localStorage.getItem(KEY)) || []; } catch { all = []; }
  localStorage.setItem(KEY, JSON.stringify([...all, review]));
}

export default function ReviewForm({ book, user, onDone, onCancel }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [errors, setErrors] = useState({});

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (!stars) err.stars = 'Vui lòng chọn số sao.';
    if (text.trim().length < 20) err.text = 'Nội dung cần ít nhất 20 ký tự.';
    setErrors(err);
    if (Object.keys(err).length) return;
    saveReview({ sku: book.sku, userId: user.id, stars, text: text.trim(), status: 'pending', createdAt: new Date().toISOString() });
    onDone();
  };

  return (
    <form className="panel" onSubmit={submit} noValidate style={{ maxWidth: 640, marginTop: 16 }}>
      <fieldset className="stars" aria-label="Chọn số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className={n <= stars ? 'on' : ''} aria-label={`${n} sao`} aria-pressed={n === stars} onClick={() => { setStars(n); setErrors({ ...errors, stars: undefined }); }}>★</button>
        ))}
      </fieldset>
      {errors.stars && <p className="field__error" role="alert">{errors.stars}</p>}
      <p className="small muted">Hãy chia sẻ về nội dung sách và cảm nhận khi đọc. Tình trạng từng cuốn đã có phần mô tả riêng.</p>
      <textarea className="input" rows={4} value={text} onChange={(e) => { setText(e.target.value); setErrors({ ...errors, text: undefined }); }} aria-label="Nội dung đánh giá" aria-invalid={Boolean(errors.text)} />
      <p className="small muted" style={{ margin: '4px 0 0', textAlign: 'right' }}>{text.trim().length} ký tự (tối thiểu 20)</p>
      {errors.text && <p className="field__error" role="alert">{errors.text}</p>}
      <div className="cta-row" style={{ marginBottom: 0 }}>
        <button type="submit" className="btn btn--primary">Gửi đánh giá</button>
        <button type="button" className="btn" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}
