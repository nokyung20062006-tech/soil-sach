import { Link } from 'react-router-dom';
import { Icon } from '../components/ui.jsx';

// Khung tạm cho trang chưa xây. `spec` chỉ hiện cho nhóm phát triển biết đặc tả nằm đâu.
export default function ComingSoon({ title, spec }) {
  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><span>{title}</span>
      </nav>
      <div className="empty">
        <div className="img-placeholder"><Icon name="book" /></div>
        <h1>{title}</h1>
        <p className="muted">Trang này đang được xây dựng.</p>
        {spec && <p className="small muted">Đặc tả: <code>{spec}</code></p>}
        <Link className="btn btn--primary" to="/tat-ca-sach">Khám phá sách</Link>
      </div>
    </div>
  );
}
