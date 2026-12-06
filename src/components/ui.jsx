import { useEffect, useState } from 'react';
import { conditionInfo } from '../lib/constants.js';
import { isTbd } from '../lib/format.js';

// Một component placeholder dùng chung cho mọi chỗ có ảnh (docs/product.md mục 2).
export function BookImage({ src, title, label = 'Ảnh bìa', className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={title}
        className={`img-placeholder ${className}`}
        style={{ objectFit: 'cover', padding: 0, width: '100%' }}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className={`img-placeholder ${className}`} role="img" aria-label={`${label}: ${title}`}>
      <span className="img-placeholder__title">{title}</span>
      <span className="img-placeholder__label">{label}</span>
    </div>
  );
}

export function ConditionBadge({ condition }) {
  const info = conditionInfo(condition);
  return (
    <span className="badge badge--condition">
      {condition} <span className="dots" aria-hidden="true">{info?.icon}</span>
    </span>
  );
}

export const SoldBadge = ({ className = '' }) => <span className={`badge badge--sold ${className}`}>ĐÃ BÁN</span>;
export const NewBadge = ({ className = '' }) => <span className={`badge badge--new ${className}`}>Mới lên kệ</span>;
export const DemoTag = () => <span className="demo-tag">Demo</span>;

// Hiện giá trị; nếu còn là [TBD: ...] thì tô nền vàng để nhóm dễ thấy.
export const Value = ({ v }) => (isTbd(v) ? <span className="tbd">{v}</span> : <>{v}</>);

export function Icon({ name }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', viewBox: '0 0 24 24', 'aria-hidden': true };
  switch (name) {
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
    case 'user':
      return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;
    case 'cart':
      return <svg {...common}><path d="M3 4h2l2.2 11h11l2-8H6.2" /><circle cx="9" cy="20" r="1.3" /><circle cx="17" cy="20" r="1.3" /></svg>;
    case 'menu':
      return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case 'close':
      return <svg {...common}><path d="M6 6l12 12M18 6 6 18" /></svg>;
    case 'book':
      return <svg {...common}><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5" /></svg>;
    case 'camera':
      return <svg {...common}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
    case 'check':
      return <svg {...common}><path d="M5 12.5 10 17l9-10" /></svg>;
    case 'shield':
      return <svg {...common}><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z" /></svg>;
    case 'leaf':
      return <svg {...common}><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z" /><path d="M5 19 13 11" /></svg>;
    case 'open-book':
      return <svg {...common}><path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z" /><path d="M12 6v14" /></svg>;
    case 'chat':
      return <svg {...common}><path d="M4 5h16v11H9l-5 4z" /></svg>;
    case 'recycle':
      return <svg {...common}><path d="M7 19H4l3-5" /><path d="M17 19h3l-3-5" /><path d="M9 6l3-3 3 3" /><path d="M12 3v7M7 14l5 5 5-5" /></svg>;
    case 'chevron-left':
      return <svg {...common}><path d="m15 6-6 6 6 6" /></svg>;
    case 'chevron-right':
      return <svg {...common}><path d="m9 6 6 6-6 6" /></svg>;
    default:
      return null;
  }
}

export function ConfirmDialog({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel }) {
  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        {title && <h3>{title}</h3>}
        <p style={{ margin: 0 }}>{message}</p>
        <div className="dialog__actions">
          <button className="btn" onClick={onCancel} autoFocus>{cancelLabel}</button>
          <button className="btn btn--primary" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// Hiện chữ có **đậm** và [TBD: ...] (tô vàng) như trong tài liệu đặc tả.
export function RichText({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[TBD:[^\]]*\])/g).filter(Boolean);
  return parts.map((p, i) => {
    if (p.startsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('[TBD')) return <span key={i} className="tbd">{p}</span>;
    return <span key={i}>{p}</span>;
  });
}

export const initials = (name) => (name || '?').trim().split(/\s+/).slice(-1)[0][0].toUpperCase();

// Ảnh đại diện tròn, chưa có ảnh thì dùng chữ cái đầu (docs/page-specs.md mục 4.3).
export function Avatar({ user, large }) {
  const cls = `avatar${large ? ' avatar--lg' : ''}`;
  const src = user?.avatar || user?.avatarUrl || '';
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return <img src={src} alt="" className={cls} style={{ objectFit: 'cover' }} onError={() => setFailed(true)} />;
  }
  return <span className={cls} aria-hidden="true">{initials(user?.displayName || user?.name)}</span>;
}
