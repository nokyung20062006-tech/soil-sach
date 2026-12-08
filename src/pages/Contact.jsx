import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { isValidPhone } from '../../shared/rules.js';

// Trang Liên hệ – docs/page-specs.md mục 2.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOPICS = ['Đơn hàng', 'Bán lại sách', 'Đánh giá', 'Góp ý khác'];

const FAQ = [
  ['Bao lâu thì mình nhận được sách?', 'Sách được đóng gói cẩn thận và gửi đi theo quy định vận chuyển tại Điều khoản. Bạn có thể theo dõi tiến trình tại mục Theo dõi đơn hàng.'],
  ['Khi nào được đổi trả hoặc hoàn tiền?', 'Soil Sách hỗ trợ đổi trả nếu sách giao sai, thiếu, hư hỏng nặng khi vận chuyển hoặc khác rõ rệt so với mô tả trên trang chi tiết.'],
  ['Điểm Xanh dùng như thế nào?', '100 Điểm Xanh tương đương 1.000đ (1 điểm = 10đ), dùng tối đa 20% giá trị tiền sách mỗi đơn khi bạn đã đăng nhập và không đổi thành tiền mặt.'],
  ['Làm sao để bán lại sách cũ?', <>Bạn gửi thông tin và ảnh sách tại trang Bán lại sách cũ. Soil Sách sẽ xem xét, báo giá bằng Điểm Xanh và cập nhật từng bước trong Tài khoản. <Link to="/ban-lai-sach">Bấm vào đây để tìm hiểu thêm</Link></>],
];

const EMPTY = { name: '', contact: '', topic: '', orderCode: '', message: '' };

function ChannelIcon({ name }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    viewBox: '0 0 24 24',
    'aria-hidden': true,
  };
  switch (name) {
    case 'phone':
      return <svg {...common}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>;
    case 'mail':
      return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
    case 'share':
      return <svg {...common}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.7 6.8-4.4M8.6 13.3l6.8 4.4" /></svg>;
    case 'pin':
      return <svg {...common}><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" /></svg>;
    default:
      return null;
  }
}

export default function Contact() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard?.writeText('hello@soilsach.example');
    } catch {
      // Fallback: vẫn hiển thị phản hồi để người dùng thấy địa chỉ email.
    }
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  useEffect(() => {
    if (!user) return;
    setForm((cur) => {
      if (cur.name || cur.contact) return cur;
      return { ...cur, name: user.name || user.displayName || '', contact: user.email || user.phone || '' };
    });
  }, [user]);

  const set = (k, v) => {
    setForm((cur) => ({ ...cur, [k]: v, ...(k === 'topic' && v !== 'Đơn hàng' ? { orderCode: '' } : {}) }));
    setErrors((cur) => ({ ...cur, [k]: undefined, form: undefined }));
  };

  const validate = () => {
    const err = {};
    if (!form.name.trim()) err.name = 'Vui lòng nhập họ và tên.';
    const rawContact = form.contact.trim();
    if (!rawContact) {
      err.contact = 'Vui lòng nhập email hoặc số điện thoại để chúng mình phản hồi.';
    } else if (!EMAIL_RE.test(rawContact) && !isValidPhone(rawContact)) {
      err.contact = 'Vui lòng nhập email hoặc số điện thoại hợp lệ.';
    }
    if (!form.topic) err.topic = 'Vui lòng chọn chủ đề.';
    const msg = form.message.trim();
    if (msg.length < 20) err.message = 'Nội dung cần ít nhất 20 ký tự.';
    else if (msg.length > 1000) err.message = 'Nội dung tối đa 1.000 ký tự.';
    return err;
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = validate();
    setErrors(err);
    if (Object.keys(err).length) return;

    setSubmitting(true);
    try {
      const res = await api('/api/contact', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          contact: form.contact.trim(),
          topic: form.topic,
          orderCode: form.topic === 'Đơn hàng' ? form.orderCode.trim() : '',
          message: form.message.trim(),
        },
      });
      setSent(res);
      setForm(EMPTY);
    } catch (apiErr) {
      setErrors(apiErr?.fieldErrors || { form: apiErr?.message || 'Không thể gửi yêu cầu liên hệ.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 1000 }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><span>Liên hệ</span>
      </nav>

      <h1>Liên hệ Soil Sách</h1>
      <p className="muted" style={{ maxWidth: '62ch' }}>
        Có thắc mắc về đơn hàng, sách bán lại hay đánh giá? Chọn kênh phù hợp bên dưới.
      </p>

      <section className="contact-channels" aria-label="Các kênh liên hệ">
        <article className="panel contact-card">
          <div className="contact-card__icon"><ChannelIcon name="phone" /></div>
          <h2>Hotline và Zalo</h2>
          <p className="small"><a href="tel:0900000000">0900 000 000</a> · 08:30 – 21:00 hằng ngày</p>
          <a href="tel:0900000000" className="btn btn--small contact-call">
            Gọi
          </a>
        </article>

        <article className="panel contact-card">
          <div className="contact-card__icon"><ChannelIcon name="mail" /></div>
          <h2>Email</h2>
          <p className="small"><a href="mailto:hello@soilsach.example">hello@soilsach.example</a></p>
          <button
            type="button"
            className="btn btn--small"
            onClick={copyEmail}
          >
            {copiedEmail ? 'Đã sao chép' : 'Sao chép'}
          </button>
          {copiedEmail && <span className="small ok-text" role="status">Đã sao chép email.</span>}
        </article>

        <article className="panel contact-card">
          <div className="contact-card__icon"><ChannelIcon name="share" /></div>
          <h2>Mạng xã hội</h2>
          <p className="small">Facebook: Soil Sách</p>
          <p className="small">Instagram: @soilsach.vn</p>
          <p className="small">TikTok: @soilsach.vn</p>
        </article>

        <article className="panel contact-card">
          <div className="contact-card__icon"><ChannelIcon name="pin" /></div>
          <h2>Điểm nhận sách</h2>
          <p className="small">Số 15 Đường D5, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh</p>
          <span className="small muted">Nhận sách trực tiếp từ 08:30 – 21:00 hằng ngày.</span>
        </article>
      </section>

      <div className="contact-layout">
        <section className="panel" style={{ margin: 0 }}>
          <h2>Gửi tin nhắn</h2>
          {sent ? (
            <div className="success-panel" role="status" style={{ padding: '16px 0' }}>
              <span className="success-head__icon"><Icon name="check" /></span>
              <p style={{ fontSize: '1.05rem', marginBottom: 8 }}>
                {sent.message}
              </p>
              {sent.id && <p className="small muted">Mã ghi nhận: <strong>{sent.id}</strong></p>}
              <button type="button" className="btn btn--small" onClick={() => setSent(null)}>
                Gửi yêu cầu khác
              </button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="contact-form">
              <div className={`field${errors.name ? ' field--error' : ''}`}>
                <label htmlFor="ct-name">Họ và tên *</label>
                <input id="ct-name" className="input" maxLength={100} value={form.name} onChange={(e) => set('name', e.target.value)} aria-invalid={Boolean(errors.name)} />
                {errors.name && <p className="field__error" role="alert">{errors.name}</p>}
              </div>

              <div className={`field${errors.contact ? ' field--error' : ''}`}>
                <label htmlFor="ct-contact">Email hoặc số điện thoại *</label>
                <input
                  id="ct-contact"
                  className="input"
                  value={form.contact}
                  onChange={(e) => set('contact', e.target.value)}
                  placeholder="Ví dụ: ten@email.com hoặc 09xxxxxxxx"
                  aria-invalid={Boolean(errors.contact)}
                />
                {errors.contact && <p className="field__error" role="alert">{errors.contact}</p>}
              </div>

              <div className={`field${errors.topic ? ' field--error' : ''}`}>
                <label htmlFor="ct-topic">Chủ đề *</label>
                <select id="ct-topic" className="input" value={form.topic} onChange={(e) => set('topic', e.target.value)} aria-invalid={Boolean(errors.topic)}>
                  <option value="">Chọn chủ đề</option>
                  {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                {errors.topic && <p className="field__error" role="alert">{errors.topic}</p>}
              </div>

              {form.topic === 'Đơn hàng' && (
                <div className="field">
                  <label htmlFor="ct-order">Mã đơn hàng <span className="muted small" style={{ fontWeight: 400 }}>(không bắt buộc)</span></label>
                  <input id="ct-order" className="input" maxLength={40} value={form.orderCode} onChange={(e) => set('orderCode', e.target.value)} placeholder="Ví dụ: SS-20261205-001" />
                </div>
              )}

              <div className={`field${errors.message ? ' field--error' : ''}`}>
                <label htmlFor="ct-message">Nội dung *</label>
                <textarea
                  id="ct-message"
                  className="input"
                  rows={5}
                  maxLength={1000}
                  value={form.message}
                  onChange={(e) => set('message', e.target.value)}
                  placeholder="Mô tả chi tiết vấn đề hoặc góp ý của bạn (ít nhất 20 ký tự)..."
                  aria-invalid={Boolean(errors.message)}
                />
                <div className="contact-msg-foot">
                  {errors.message ? <p className="field__error" role="alert" style={{ margin: 0 }}>{errors.message}</p> : <span />}
                  <span className="small muted">{form.message.length}/1000</span>
                </div>
              </div>

              {errors.form && <p className="field__error" role="alert">{errors.form}</p>}

              <div>
                <button type="submit" className="btn btn--primary" disabled={submitting}>
                  {submitting ? 'Đang gửi...' : 'Gửi'}
                </button>
              </div>
            </form>
          )}
        </section>

        <aside className="contact-side">
          <div className="panel map-box" style={{ margin: 0 }}>
            <h2>Bản đồ</h2>
            <div className="map-placeholder" role="img" aria-label="Bản đồ địa điểm Soil Sách">
              <ChannelIcon name="pin" />
              <span>Bản đồ điểm nhận sách</span>
              <span className="small">Số 15 Đường D5, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh</span>
            </div>
            <a
              className="btn btn--small"
              href="https://www.google.com/maps/search/?api=1&query=S%E1%BB%91+15+%C4%90%C6%B0%E1%BB%9Dng+D5%2C+Ph%C6%B0%E1%BB%9Dng+Th%E1%BA%A1nh+M%E1%BB%B9+T%C3%A2y%2C+TP.+H%E1%BB%93+Ch%C3%AD+Minh"
              target="_blank"
              rel="noopener noreferrer"
            >
              Chỉ đường
            </a>
          </div>

          <div className="panel" style={{ margin: 0 }}>
            <h2>Câu hỏi thường gặp</h2>
            <div className="faq">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p className="small">{a}</p>
                </details>
              ))}
            </div>
            <p className="small" style={{ margin: '14px 0 0' }}>
              <Link to="/dieu-khoan">Xem đầy đủ Điều khoản và Điều kiện</Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
