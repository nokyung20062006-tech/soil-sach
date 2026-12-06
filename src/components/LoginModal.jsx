import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { DemoTag, Icon } from './ui.jsx';

// Modal Đăng nhập / Đăng ký / Quên mật khẩu – docs/product.md mục 3.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1C3.4 21.4 7.4 24 12 24z" />
      <path fill="#FBBC05" d="M5.4 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4V6.5H1.4C.5 8.2 0 10 0 12s.5 3.8 1.4 5.5l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.5l4 3.1c.9-2.8 3.5-4.8 6.6-4.8z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
    </svg>
  );
}

function Field({ id, label, error, hint, children, extra }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <label htmlFor={id}>{label}</label>
        {extra}
      </div>
      {children}
      {error ? <p className="field__error" id={`${id}-err`} role="alert">{error}</p> : hint && <p className="small muted" style={{ margin: '5px 0 0' }}>{hint}</p>}
    </div>
  );
}

export default function LoginModal() {
  const { modal, closeModal, setModalMode, login, signup, loginDemo } = useAuth();
  const mode = modal?.mode;
  const [form, setForm] = useState({ name: '', email: '', password: '', agree: false });
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    setErrors({});
    setSent(false);
    setLoading(false);
    setShowPw(false);
    // Đóng modal thì xóa dữ liệu đã nhập (nhất là mật khẩu).
    if (!mode) setForm({ name: '', email: '', password: '', agree: false });
  }, [mode]);

  useEffect(() => {
    if (!modal) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeModal();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector('input')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [modal, closeModal]);

  if (!modal) return null;

  const set = (k) => (e) => {
    setForm({ ...form, [k]: k === 'agree' ? e.target.checked : e.target.value });
    if (errors[k] || errors.form) setErrors({ ...errors, [k]: undefined, form: undefined });
  };

  // Mô phỏng độ trễ mạng để hiện trạng thái đang tải.
  const withLoading = (fn) => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      fn();
    }, 400);
  };

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (mode === 'signup' && !form.name.trim()) err.name = 'Vui lòng nhập họ và tên.';
    if (!EMAIL_RE.test(form.email.trim())) err.email = 'Email chưa đúng định dạng.';
    if (mode === 'signup' && form.password.length < 8) err.password = 'Mật khẩu cần ít nhất 8 ký tự.';
    if (mode === 'login' && !form.password) err.password = 'Vui lòng nhập mật khẩu.';
    if (mode === 'signup' && !form.agree) err.agree = 'Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật.';
    setErrors(err);
    if (Object.keys(err).length) return;

    withLoading(() => {
      if (mode === 'forgot') return setSent(true);
      if (mode === 'login') {
        const r = login(form.email, form.password);
        if (r.error) setErrors({ form: r.error });
        return undefined;
      }
      const r = signup(form.name, form.email, form.password);
      if (r.error === 'exists') setErrors({ email: 'exists' });
      return undefined;
    });
  };

  const social = (
    <>
      <div style={{ display: 'grid', gap: 10 }}>
        <button type="button" className="btn btn--social" onClick={() => withLoading(loginDemo)} disabled={loading}>
          <GoogleMark /> Tiếp tục với Google <DemoTag />
        </button>
        <button type="button" className="btn btn--social" onClick={() => withLoading(loginDemo)} disabled={loading}>
          <FacebookMark /> Tiếp tục với Facebook <DemoTag />
        </button>
      </div>
      <div className="divider"><span>hoặc</span></div>
    </>
  );

  const emailField = (
    <Field id="auth-email" label="Email" error={errors.email === 'exists' ? (
      <>Email này đã có tài khoản. <button type="button" className="link-btn" onClick={() => setModalMode('login')}>Bạn muốn đăng nhập?</button></>
    ) : errors.email}>
      <input id="auth-email" className="input" type="email" autoComplete="email" placeholder="Email của bạn" value={form.email} onChange={set('email')} aria-invalid={Boolean(errors.email)} />
    </Field>
  );

  const passwordField = (
    <Field
      id="auth-password"
      label="Mật khẩu"
      error={errors.password}
      hint={mode === 'signup' ? 'Ít nhất 8 ký tự.' : null}
      extra={mode === 'login' && <button type="button" className="link-btn small" onClick={() => setModalMode('forgot')}>Quên mật khẩu?</button>}
    >
      <div className="pw-wrap">
        <input id="auth-password" className="input" type={showPw ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} aria-invalid={Boolean(errors.password)} />
        <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{showPw ? 'Ẩn' : 'Hiện'}</button>
      </div>
    </Field>
  );

  const submitBtn = (label) => (
    <button type="submit" className="btn btn--primary btn--block" disabled={loading} aria-busy={loading}>
      {loading ? 'Đang xử lý...' : label}
    </button>
  );

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
      <div className="dialog auth" role="dialog" aria-modal="true" aria-labelledby="auth-title" ref={dialogRef}>
        <button className="icon-btn auth__close" onClick={closeModal} aria-label="Đóng"><Icon name="close" /></button>
        <img src="/logo-mark.png" alt="Soil Sách" className="auth__logo" />

        {mode === 'login' && (
          <form onSubmit={submit} noValidate>
            <h2 id="auth-title">Chào mừng bạn trở lại</h2>
            <p className="small muted">Đăng nhập để lưu sách yêu thích, dùng Điểm Xanh và theo dõi đơn hàng.</p>
            {social}
            <div className="auth__fields">
              {emailField}
              {passwordField}
              {errors.form && <p className="field__error" role="alert" style={{ margin: 0 }}>{errors.form}</p>}
              {submitBtn('Đăng nhập')}
            </div>
            <p className="small auth__switch">Chưa có tài khoản? <button type="button" className="link-btn" onClick={() => setModalMode('signup')}>Đăng ký</button></p>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={submit} noValidate>
            <h2 id="auth-title">Tạo tài khoản Soil Sách</h2>
            {social}
            <div className="auth__fields">
              <Field id="auth-name" label="Họ và tên" error={errors.name}>
                <input id="auth-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={Boolean(errors.name)} />
              </Field>
              {emailField}
              {passwordField}
              <label className={`check agree${errors.agree ? ' agree--error' : ''}`}>
                <input type="checkbox" checked={form.agree} onChange={set('agree')} />
                <span>Mình đồng ý với <Link to="/dieu-khoan" target="_blank" rel="noopener">Điều khoản sử dụng và Chính sách bảo mật</Link></span>
              </label>
              {errors.agree && <p className="field__error" role="alert" style={{ margin: 0 }}>{errors.agree}</p>}
              {submitBtn('Tạo tài khoản')}
            </div>
            <p className="small auth__switch">Đã có tài khoản? <button type="button" className="link-btn" onClick={() => setModalMode('login')}>Đăng nhập</button></p>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={submit} noValidate>
            <h2 id="auth-title">Quên mật khẩu</h2>
            {sent ? (
              <p>Mình đã gửi email cho bạn. Kiểm tra cả hộp thư rác nhé. <DemoTag /></p>
            ) : (
              <div className="auth__fields">
                {emailField}
                {submitBtn('Gửi liên kết đặt lại mật khẩu')}
              </div>
            )}
            <p className="small auth__switch"><button type="button" className="link-btn" onClick={() => setModalMode('login')}>Quay lại đăng nhập</button></p>
          </form>
        )}
      </div>
    </div>
  );
}
