import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoTag, Icon, RichText } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { CATEGORIES, CONDITIONS } from '../lib/constants.js';
import { formatDate, formatPoints } from '../lib/format.js';
import {
  BUYBACK_STATUS, DELIVERY_METHODS, STATUS_HELP, actBuyback, clearDraft, createBuyback, deliveryLabel,
  fetchBuybacks, loadDraft, saveDraft,
} from '../lib/buyback.js';
import { uploadImages } from '../lib/upload.js';

// Bán lại sách cũ – docs/page-specs.md mục 1.
const PHOTO_LABELS = ['Bìa trước', 'Bìa sau', 'Gáy', 'Ruột', 'Vết hư', 'Ảnh thêm', 'Ảnh thêm', 'Ảnh thêm'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const BENEFITS = [
  ['leaf', 'Nhận Điểm Xanh để mua sách mới'],
  ['check', 'Quy trình rõ ràng từng bước'],
  ['shield', 'Sách được kiểm tra tình trạng trước khi nhận giá'],
];

const STEPS = [
  'Gửi thông tin sách (form bên dưới)',
  'Soil Sách xem xét và báo giá',
  'Bạn chấp nhận hoặc từ chối',
  'Gửi sách theo hình thức đã chọn',
  'Soil Sách kiểm tra và hoàn tất, cộng điểm',
];

const FAQ = [
  ['Soil Sách trả giá dựa trên gì?', 'Tại Soil Sách, chúng mình có bảng giá cố định riêng dựa trên các tiêu chí như ngoại hình, kết cấu, ruột sách, cách bảo quản, phụ kiện đi kèm, độ hiếm, phiên bản sách, nhu cầu thị trường cũng như giá trị của từng quyển sách.'],
  ['Tôi có thể từ chối đề xuất không?', 'Có. Từ chối không mất điểm và không mất phí.'],
  ['Sách không được nhận thì sao?', 'Soil Sách thông báo lý do; nếu sách không đạt tiêu chuẩn, Soil Sách sẽ tự tiêu hủy.'],
  ['Điểm Xanh nhận được khi nào?', 'Khi trạng thái Hoàn tất. Điểm có hạn 12 tháng theo Điều khoản mục 8.'],
  ['Có đổi sách lấy sách không?', 'Có thể đổi bằng điểm Xanh để mua sách trong shop. Không đổi lấy tiền mặt (theo Điều khoản mục 8).'],
];

const CHECKS = [
  ['yellowing', 'Ố vàng', ['Không', 'Nhẹ', 'Nhiều']],
  ['markings', 'Ghi chú, gạch chân', ['Không', 'Có']],
  ['coverTear', 'Rách bìa', ['Không', 'Có']],
  ['missingPages', 'Mất trang', ['Không', 'Có']],
];

const EMPTY = {
  title: '', author: '', publisher: '', year: '', isbn: '', categories: [], quantity: '1',
  condition: '', yellowing: 'Không', markings: 'Không', coverTear: 'Không', missingPages: 'Không', note: '',
  photos: [], delivery: '',
};

function validate(f) {
  const e = {};
  if (!f.title.trim()) e.title = 'Vui lòng nhập tên sách.';
  else if (f.title.trim().length > 120) e.title = 'Tên sách tối đa 120 ký tự.';
  if (!f.author.trim()) e.author = 'Vui lòng nhập tác giả.';
  else if (f.author.trim().length > 120) e.author = 'Tên tác giả tối đa 120 ký tự.';
  if (f.year && !/^\d{4}$/.test(f.year)) e.year = 'Năm xuất bản gồm 4 chữ số.';
  if (f.isbn && !/^[A-Za-z0-9]+$/.test(f.isbn)) e.isbn = 'ISBN chỉ nhập chữ và số.';
  if (f.categories.length < 1) e.categories = 'Vui lòng chọn 1 đến 2 thể loại.';
  const q = Number(f.quantity);
  if (!f.quantity || !Number.isInteger(q) || q < 1) e.quantity = 'Vui lòng nhập số lượng từ 1 cuốn.';
  else if (q > 50) e.quantity = 'Lô lớn hơn 50 cuốn, vui lòng liên hệ Soil Sách';
  if (!f.condition) e.condition = 'Vui lòng chọn mức độ tình trạng.';
  if (f.note.length > 300) e.note = 'Ghi chú tối đa 300 ký tự.';
  if (f.photos.length < 3) e.photos = 'Vui lòng thêm ít nhất 3 ảnh: bìa trước, bìa sau, gáy...';
  if (!f.delivery) e.delivery = 'Vui lòng chọn hình thức giao sách.';
  return e;
}

function SellForm() {
  const navigate = useNavigate();
  const { user, demoToolsEnabled, requireLogin } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [sent, setSent] = useState(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const loadedFor = useRef(null);

  // Đăng nhập thì khôi phục nháp (nếu form còn trống).
  useEffect(() => {
    if (!user || loadedFor.current === user.id) return;
    loadedFor.current = user.id;
    const draft = loadDraft(user.id);
    if (draft && JSON.stringify(form) === JSON.stringify(EMPTY)) {
      const safePhotos = Array.isArray(draft.photos)
        ? draft.photos.filter(
            (p) => typeof p === 'string' && (p.startsWith('/api/media/') || (demoToolsEnabled && p.startsWith('demo:')))
          )
        : [];
      setForm({ ...EMPTY, ...draft, photos: safePhotos });
      setNotice('Đã mở lại bản nháp bạn lưu trước đó.');
    }
  }, [user, demoToolsEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));
    setNotice(null);
  };

  const addPhotos = async (files) => {
    const list = [...files].slice(0, Math.max(0, 8 - form.photos.length));
    if (!list.length) return;
    if (!user) {
      requireLogin(() => setNotice('Bạn đã đăng nhập. Vui lòng chọn lại ảnh để tải lên.'));
      return;
    }
    setUploadingPhotos(true);
    setUploadProgress({ done: 0, total: list.length });
    setErrors((e) => ({ ...e, photos: undefined }));
    try {
      const { error } = await uploadImages(list, {
        scope: 'buybacks',
        maxBytes: MAX_PHOTO_BYTES,
        allowedTypes: new Set(['image/jpeg', 'image/png']),
        onEach: (url) => setForm((f) => ({ ...f, photos: [...f.photos, url].slice(0, 8) })),
        onProgress: (done, total) => setUploadProgress({ done, total }),
      });
      if (error) setErrors((e) => ({ ...e, photos: error }));
    } catch (err) {
      setErrors((e) => ({ ...e, photos: err?.message || 'Không thể tải ảnh lên. Vui lòng thử lại.' }));
    } finally {
      setUploadingPhotos(false);
      setUploadProgress(null);
    }
    return undefined;
  };

  const useDemoPhotos = () => {
    const demoSamples = ['demo:bia-truoc', 'demo:bia-sau', 'demo:gay'];
    const needed = Math.max(0, 3 - form.photos.length);
    set('photos', [...form.photos, ...demoSamples.slice(0, needed)].slice(0, 8));
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = validate(form);
    setErrors(err);
    if (Object.keys(err).length) {
      const first = Object.keys(err)[0];
      document.getElementById(`sb-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Chưa đăng nhập: mở modal, giữ nguyên dữ liệu đã nhập; đăng nhập xong bấm gửi lại.
    if (!user) {
      requireLogin(() => setNotice('Bạn đã đăng nhập. Kiểm tra lại thông tin và bấm "Gửi yêu cầu".'));
      return;
    }
    setSubmitting(true);
    try {
      const req = await createBuyback({
        ...form,
        title: form.title.trim(),
        author: form.author.trim(),
        publisher: form.publisher.trim(),
        year: form.year.trim(),
        isbn: form.isbn.trim(),
        quantity: Number(form.quantity),
        note: form.note.trim(),
      });
      clearDraft(user.id);
      setForm(EMPTY);
      setSent(req);
    } catch (apiErr) {
      setErrors(apiErr?.fieldErrors || { form: apiErr?.message || 'Không thể gửi yêu cầu thu mua.' });
    } finally {
      setSubmitting(false);
    }
  };

  const draft = () => {
    if (!user) {
      requireLogin(() => setNotice('Bạn đã đăng nhập. Bấm "Lưu nháp" lần nữa để lưu.'));
      return;
    }
    saveDraft(user.id, form);
    setNotice('Đã lưu nháp. Bạn có thể quay lại hoàn thiện sau.');
  };

  if (sent) {
    return (
      <div className="panel success-panel" role="status">
        <span className="success-head__icon"><Icon name="check" /></span>
        <p style={{ fontSize: '1.05rem' }}>
          Đã gửi yêu cầu bán lại sách. Soil Sách sẽ báo giá trong 1–2 ngày làm việc. Bạn theo dõi tại Tài khoản → Bán lại sách.
        </p>
        <div className="cta-row" style={{ justifyContent: 'center', marginBottom: 0 }}>
          <Link to="/tai-khoan/ban-lai-sach" className="btn btn--primary">Xem yêu cầu của tôi</Link>
          <button className="btn" onClick={() => setSent(null)}>Gửi thêm sách khác</button>
        </div>
      </div>
    );
  }

  const fieldErr = (k) => errors[k] && <p className="field__error" role="alert">{errors[k]}</p>;
  const text = (k, label, props = {}) => {
    const { hint, ...inputProps } = props;
    return (
      <div className={`field${errors[k] ? ' field--error' : ''}`}>
        <label htmlFor={`sb-${k}`}>{label}</label>
        <input id={`sb-${k}`} className="input" value={form[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={Boolean(errors[k])} {...inputProps} />
        {hint && <p className="small muted" style={{ margin: '4px 0 0' }}>{hint}</p>}
        {fieldErr(k)}
      </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="sell-form">
      {!user && (
        <div className="alert alert--info" style={{ marginTop: 0 }}>
          Bạn cần đăng nhập để gửi yêu cầu. <button type="button" className="link-btn" onClick={() => requireLogin()}>Đăng nhập</button> – thông tin đã nhập vẫn được giữ nguyên.
        </div>
      )}

      <section className="panel">
        <h3>Thông tin sách</h3>
        <div className="form-grid">
          <div className="form-grid__full">
            {text('title', 'Tên sách *', {
              maxLength: 120,
              placeholder: 'Ví dụ: Tên sách 1, Tên sách 2...',
              hint: 'Bạn có thể gửi nhiều quyển sách, điền thông tin "Tên sách 1, Tên sách 2,..." nhé.',
            })}
          </div>
          {text('author', 'Tác giả *', { maxLength: 120 })}
          {text('publisher', 'Nhà xuất bản')}
          {text('year', 'Năm xuất bản', { inputMode: 'numeric', maxLength: 4, placeholder: 'Ví dụ: 2018' })}
          {text('isbn', 'ISBN', { maxLength: 17 })}
          <div className={`field${errors.quantity ? ' field--error' : ''}`}>
            <label htmlFor="sb-quantity">Số lượng cuốn *</label>
            <input id="sb-quantity" className="input" type="number" min={1} max={50} value={form.quantity} onChange={(e) => set('quantity', e.target.value)} aria-invalid={Boolean(errors.quantity)} />
            {errors.quantity ? fieldErr('quantity') : <p className="small muted" style={{ margin: '4px 0 0' }}>Từ 1 đến 50 cuốn mỗi lần gửi.</p>}
          </div>
        </div>
        <fieldset className="filter-group" id="sb-categories" style={{ marginTop: 12 }}>
          <legend>Thể loại * <span className="muted small" style={{ fontWeight: 400 }}>(chọn 1 đến 2)</span></legend>
          <div className="chips">
            {CATEGORIES.map((c) => {
              const on = form.categories.includes(c.name);
              const full = !on && form.categories.length >= 2;
              return (
                <button type="button" key={c.slug} className={`chip${on ? ' active' : ''}`} aria-pressed={on} disabled={full} style={full ? { opacity: 0.45 } : undefined}
                  onClick={() => set('categories', on ? form.categories.filter((x) => x !== c.name) : [...form.categories, c.name])}>
                  {c.name}
                </button>
              );
            })}
          </div>
          {fieldErr('categories')}
        </fieldset>
      </section>

      <section className="panel">
        <h3>Tình trạng <span className="muted small" style={{ fontWeight: 400 }}>(bạn tự khai, Soil Sách kiểm tra lại)</span></h3>
        <fieldset className="filter-group filter-group--plain" id="sb-condition">
          <legend>Mức độ *</legend>
          <div className="cond-options">
            {CONDITIONS.map((c) => (
              <label key={c.name} className={`option${form.condition === c.name ? ' option--selected' : ''}`}>
                <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input type="radio" name="sb-condition" checked={form.condition === c.name} onChange={() => set('condition', c.name)} />
                  <span><strong>{c.name}</strong> <span className="cond-dots" aria-hidden="true">{c.icon}</span><br /><span className="small muted">{c.meaning}</span></span>
                </span>
              </label>
            ))}
          </div>
          {fieldErr('condition')}
        </fieldset>
        <div className="check-grid">
          {CHECKS.map(([k, label, opts]) => (
            <fieldset key={k} className="seg">
              <legend>{label}</legend>
              {opts.map((o) => (
                <label key={o} className={form[k] === o ? 'on' : ''}>
                  <input type="radio" name={`sb-${k}`} checked={form[k] === o} onChange={() => set(k, o)} />
                  {o}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <div className={`field${errors.note ? ' field--error' : ''}`} style={{ marginTop: 14 }}>
          <label htmlFor="sb-note">Ghi chú thêm</label>
          <textarea
            id="sb-note"
            className="input"
            rows={2}
            maxLength={300}
            placeholder="Ví dụ: Sách 1 – ít gạch chân; Sách 2 – bìa hơi sờn..."
            value={form.note}
            onChange={(e) => set('note', e.target.value)}
            aria-invalid={Boolean(errors.note)}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginTop: 4 }}>
            <p className="small muted" style={{ margin: 0 }}>Nếu gửi nhiều quyển sách, bạn có thể ghi thêm tên sách hoặc tình trạng riêng từng cuốn tại đây.</p>
            <span className="small muted" style={{ whiteSpace: 'nowrap' }}>{form.note.length}/300</span>
          </div>
          {fieldErr('note')}
        </div>
      </section>

      <section className="panel" id="sb-photos">
        <h3>Ảnh <span className="muted small" style={{ fontWeight: 400 }}>(tối thiểu 3, tối đa 8 · JPG/PNG, mỗi ảnh tối đa 5MB)</span></h3>
        <div className="photo-grid">
          {PHOTO_LABELS.map((label, i) => {
            const p = form.photos[i];
            return (
              <div key={i} className={`photo-slot${p ? ' filled' : ''}`}>
                {p ? (
                  <>
                    {typeof p === 'string' && p.startsWith('demo:') ? (
                      <div className="img-placeholder"><Icon name="camera" /><span className="img-placeholder__label">Ảnh minh họa</span></div>
                    ) : (
                      <img src={p} alt={`Ảnh sách ${i + 1}`} className="img-placeholder" style={{ objectFit: 'cover', padding: 0, width: '100%' }} />
                    )}
                    <button
                      type="button"
                      className="photo-slot__x"
                      aria-label={`Xóa ảnh ${i + 1}`}
                      disabled={uploadingPhotos || submitting}
                      onClick={() => {
                        setForm((f) => ({ ...f, photos: f.photos.filter((_, j) => j !== i) }));
                        setErrors((e) => ({ ...e, photos: undefined, form: undefined }));
                        setNotice(null);
                      }}
                    >
                      ×
                    </button>
                  </>
                ) : (
                  <div className="img-placeholder"><span className="small muted">{label}</span></div>
                )}
              </div>
            );
          })}
        </div>
        <div className="cta-row" style={{ margin: '14px 0 0' }}>
          <label className="btn btn--small" style={{ cursor: uploadingPhotos ? 'wait' : 'pointer' }}>
            {uploadingPhotos
              ? (uploadProgress?.total ? `Đang tải ảnh (${uploadProgress.done}/${uploadProgress.total})...` : 'Đang tải ảnh...')
              : 'Chọn ảnh'}
            <input type="file" accept="image/jpeg,image/png" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} disabled={uploadingPhotos || form.photos.length >= 8} />
          </label>
          {demoToolsEnabled && form.photos.length < 3 && (
            <button type="button" className="btn btn--small" onClick={useDemoPhotos}>Dùng ảnh minh họa <DemoTag /></button>
          )}
        </div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>Ảnh được lưu riêng tư để Soil Sách kiểm tra và báo giá.</p>
        {fieldErr('photos')}
      </section>

      <section className="panel" id="sb-delivery">
        <h3>Hình thức giao sách</h3>
        <div style={{ display: 'grid', gap: 10 }}>
          {DELIVERY_METHODS.map((d) => (
            <label key={d.value} className={`option${form.delivery === d.value ? ' option--selected' : ''}`}>
              <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <input
                  type="radio"
                  name="sb-delivery"
                  checked={form.delivery === d.value}
                  onChange={() => {
                    if (d.value === 'pickup') {
                      if (user) saveDraft(user.id, form);
                      navigate('/lien-he');
                      return;
                    }
                    set('delivery', d.value);
                  }}
                  style={{ marginTop: 3 }}
                />
                <span>{d.label}{d.note && <><br /><span className="small muted">{d.note}</span></>}</span>
              </span>
            </label>
          ))}
        </div>
        {fieldErr('delivery')}
      </section>

      <div className="panel points-estimate">
        <strong>Điểm Xanh</strong>
        <p className="small muted" style={{ margin: '4px 0 0' }}>
          Điểm chính thức do Soil Sách xác nhận sau khi xem xét.
          <Link to="/dieu-khoan#diem-xanh" style={{ marginLeft: 8 }}>Tìm hiểu về Điểm Xanh →</Link>
        </p>
      </div>

      {errors.form && <p className="field__error" role="alert">{errors.form}</p>}
      {notice && <p className="ok-text" role="status">{notice}</p>}
      <div className="cta-row">
        <button type="submit" className="btn btn--primary" disabled={submitting || uploadingPhotos}>{submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}</button>
        <button type="button" className="btn" onClick={draft} disabled={submitting}>Lưu nháp</button>
      </div>
    </form>
  );
}

export default function SellBack() {
  const scrollToForm = () => document.getElementById('form-gui-sach')?.scrollIntoView({ behavior: 'smooth' });
  return (
    <>
      <section className="hero hero--short">
        <div className="container hero__inner hero__inner--split">
          <div className="hero__copy">
            <h1>Bán lại sách cũ cho Soil Sách</h1>
            <p>Sách đã đọc xong không cần nằm yên trên kệ. Soil Sách nhận lại, kiểm tra và đưa đến người đọc tiếp theo.</p>
            <button className="btn btn--primary" onClick={scrollToForm}>Gửi sách ngay</button>
          </div>
          <div className="hero__media hero__media--portrait">
            <img src="/sell-guide.jpg" alt="Những chồng sách cũ được kiểm tra và phân loại tại Soil Sách" width={321} height={428} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="info-grid info-grid--3">
            {BENEFITS.map(([icon, text]) => (
              <div key={text} className="info-box why-item">
                <span className="why-item__icon"><Icon name={icon} /></span>
                <h3 style={{ margin: 0 }}>{text}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--sand">
        <div className="container">
          <h2>Các bước</h2>
          <ol className="h-steps">
            {STEPS.map((s, i) => (
              <li key={s}><span className="steps__num">{i + 1}</span><span>{s}</span></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Loại sách nhận và không nhận</h2>
          <div className="info-grid info-grid--2">
            <div className="info-box"><h3 className="ok-text">Nhận</h3><p style={{ margin: 0 }}>Sách còn đọc được, đủ trang, bìa không rách lớn.</p></div>
            <div className="info-box"><h3 style={{ color: 'var(--burgundy)' }}>Không nhận</h3><p style={{ margin: 0 }}>Sách ẩm mốc, mất trang, sách có ghi chú quá nhiều, sách lậu hoặc in không rõ nguồn.</p></div>
          </div>
        </div>
      </section>

      <section className="section section--sand" id="form-gui-sach" style={{ scrollMarginTop: 72 }}>
        <div className="container" style={{ maxWidth: 900 }}>
          <h2>Gửi thông tin sách</h2>
          <SellForm />
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ maxWidth: 900 }}>
          <h2>Câu hỏi thường gặp</h2>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p><RichText text={a} /></p>
              </details>
            ))}
          </div>
          <div className="cta-row">
            <button className="btn btn--primary" onClick={scrollToForm}>Gửi sách ngay</button>
            <Link to="/lien-he" className="btn">Liên hệ hỗ trợ</Link>
          </div>
        </div>
      </section>
    </>
  );
}

// Danh sách yêu cầu trong Tài khoản → Bán lại sách (mục 1.6).
export function BuybackRequests({ syncTick = 0 }) {
  const { user, demoToolsEnabled, refresh } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [offers, setOffers] = useState({});
  const S = BUYBACK_STATUS;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchBuybacks()
      .then((rows) => { if (active) setList(rows); })
      .catch((err) => { if (active) setError(err?.message || 'Không thể tải danh sách yêu cầu thu mua.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, syncTick]);

  const act = async (id, action, cancelReason) => {
    setBusyId(id);
    setError('');
    try {
      const updated = await actBuyback(id, action, cancelReason);
      setList((cur) => cur.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(err?.message || 'Không thể cập nhật yêu cầu.');
    } finally {
      setBusyId('');
    }
  };

  const demoAdvance = async (r) => {
    let body;
    if (r.status === S.REVIEWING) {
      const pts = Number(offers[r.id]);
      if (!Number.isInteger(pts) || pts < 1) {
        setOffers((cur) => ({ ...cur, [`${r.id}-err`]: true }));
        setError('Vui lòng nhập số Điểm Xanh báo giá (>= 1).');
        return;
      }
      body = { offerPoints: pts };
    }
    setBusyId(r.id);
    setError('');
    try {
      const data = await api(`/api/demo/buybacks/${encodeURIComponent(r.id)}/advance`, {
        method: 'POST',
        body,
      });
      if (data?.request) {
        setList((cur) => cur.map((item) => (item.id === data.request.id ? data.request : item)));
        if (data.request.status === S.DONE) await refresh();
      }
    } catch (err) {
      setError(err?.message || 'Không thể cập nhật trạng thái demo.');
    } finally {
      setBusyId('');
    }
  };

  const adminLabel = { [S.NEW]: 'Bắt đầu xem xét', [S.REVIEWING]: 'Gửi báo giá', [S.ACCEPTED]: 'Xác nhận đã nhận sách', [S.RECEIVED]: 'Hoàn tất và cộng điểm' };

  return (
    <>
      <h2>Bán lại sách</h2>
      {error && <p className="field__error" role="alert">{error}</p>}
      {loading ? (
        <p className="muted">Đang tải danh sách yêu cầu...</p>
      ) : list.length === 0 ? (
        <>
          <p className="muted">Bạn chưa có hoạt động nào. Đọc xong một cuốn sách là bạn có thể chia sẻ cảm nhận ngay.</p>
          <Link className="btn btn--primary" to="/ban-lai-sach">Gửi sách bán lại</Link>
        </>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {list.map((r) => {
            const closed = [S.REJECTED, S.DONE, S.CANCELLED].includes(r.status);
            const canCancel = ![S.DONE, S.REJECTED, S.CANCELLED].includes(r.status);
            const busy = busyId === r.id;
            return (
              <article key={r.id} className="panel" style={{ margin: 0 }}>
                <div className="section-head" style={{ marginBottom: 6 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{r.title}</h3>
                    <div className="small muted">{r.author} · {r.quantity} cuốn · {r.condition} · {r.code || r.id} · gửi {formatDate(r.createdAt)}</div>
                  </div>
                  <span className={`status-pill${closed ? ' closed' : ''}`}>{r.status}</span>
                </div>
                <p className="small" style={{ margin: '6px 0' }}>{STATUS_HELP[r.status]}{r.status === S.CANCELLED && r.cancelReason && <> Lý do: {r.cancelReason}</>}</p>
                <p className="small muted" style={{ margin: 0 }}>Hình thức giao sách: {deliveryLabel(r.delivery)}</p>

                {Array.isArray(r.photos) && r.photos.some((p) => typeof p === 'string' && p.startsWith('/api/media/')) && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {r.photos.filter((p) => typeof p === 'string' && p.startsWith('/api/media/')).map((src, idx) => (
                      <img key={src} src={src} alt={`Ảnh thu mua ${idx + 1}`} style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6 }} />
                    ))}
                  </div>
                )}

                {r.offerPoints != null && (
                  <p style={{ margin: '10px 0 0' }}>Đề xuất thu mua: <strong className="ok-text">{formatPoints(r.offerPoints)} Điểm Xanh</strong></p>
                )}

                {r.status === S.QUOTED && (
                  <div className="cta-row" style={{ margin: '12px 0 0' }}>
                    <button className="btn btn--primary btn--small" disabled={busy} onClick={() => act(r.id, 'accept')}>Chấp nhận</button>
                    <button className="btn btn--small" disabled={busy} onClick={() => act(r.id, 'reject')}>Từ chối</button>
                  </div>
                )}
                {canCancel && (
                  <button className="link-btn small" style={{ marginTop: 10 }} disabled={busy} onClick={() => window.confirm('Hủy yêu cầu bán lại sách này?') && act(r.id, 'cancel', 'Người bán hủy yêu cầu.')}>Hủy yêu cầu</button>
                )}

                {demoToolsEnabled && adminLabel[r.status] && (
                  <div className="demo-box" style={{ marginTop: 14 }}>
                    <p className="small" style={{ margin: 0 }}><DemoTag /> Mô phỏng phía Soil Sách cập nhật trạng thái.</p>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      {r.status === S.REVIEWING && (
                        <input className="input" type="number" min={1} placeholder="Số điểm" style={{ width: 110, padding: '6px 10px' }}
                          aria-label="Điểm đề xuất (demo)" aria-invalid={Boolean(offers[`${r.id}-err`])}
                          value={offers[r.id] || ''} onChange={(e) => setOffers({ ...offers, [r.id]: e.target.value, [`${r.id}-err`]: false })} />
                      )}
                      <button type="button" className="btn btn--small" disabled={busy} onClick={() => demoAdvance(r)}>{adminLabel[r.status]}</button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
