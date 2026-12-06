import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { DemoTag, Icon } from './ui.jsx';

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

export default function LoginModal() {
  const { modal, closeModal, loginWithGoogle, loginDemo, demoToolsEnabled, googleOAuthEnabled } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);

  useEffect(() => {
    setLoading(false);
    setError(modal?.error || '');
  }, [modal]);

  useEffect(() => {
    if (!modal) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeModal();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector('button:not(.auth__close)')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [modal, closeModal]);

  if (!modal) return null;

  const onGoogle = () => {
    if (!googleOAuthEnabled) {
      setError('Đăng nhập Google chưa được cấu hình trên máy chủ.');
      return;
    }
    setError('');
    setLoading(true);
    loginWithGoogle();
  };

  const onDemo = async () => {
    setError('');
    setLoading(true);
    try {
      await loginDemo();
    } catch (err) {
      setError(err?.message || 'Không thể đăng nhập tài khoản demo.');
      setLoading(false);
    }
  };

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
      <div className="dialog auth" role="dialog" aria-modal="true" aria-labelledby="auth-title" ref={dialogRef}>
        <button className="icon-btn auth__close" onClick={closeModal} aria-label="Đóng"><Icon name="close" /></button>
        <img src="/logo-mark.png" alt="Soil Sách" className="auth__logo" />

        <h2 id="auth-title">Đăng nhập Soil Sách</h2>
        <p className="small muted">Đăng nhập bằng Google để lưu sách yêu thích, dùng Điểm Xanh và theo dõi đơn hàng.</p>

        {error && <p className="field__error" role="alert" style={{ marginBottom: 12 }}>{error}</p>}

        <div style={{ display: 'grid', gap: 10 }}>
          <button type="button" className="btn btn--social" onClick={onGoogle} disabled={loading} aria-busy={loading}>
            <GoogleMark /> {loading ? 'Đang chuyển hướng...' : 'Tiếp tục với Google'}
          </button>

          {demoToolsEnabled && (
            <>
              <div className="divider"><span>hoặc</span></div>
              <button type="button" className="btn btn--social" onClick={onDemo} disabled={loading}>
                Đăng nhập Demo (@minhanh) <DemoTag />
              </button>
            </>
          )}
        </div>

        <p className="small muted" style={{ marginTop: 16, marginBottom: 0 }}>
          Khi tiếp tục, bạn đồng ý với{' '}
          <Link to="/dieu-khoan" onClick={closeModal}>Điều khoản sử dụng và Chính sách bảo mật</Link>.
        </p>
      </div>
    </div>
  );
}
