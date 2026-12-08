import { Link } from 'react-router-dom';
import { conditionInfo } from '../lib/constants.js';
import { formatMoney, isNewArrival, isTbd } from '../lib/format.js';
import { BookImage, ConditionBadge, NewBadge, SoldBadge } from './ui.jsx';

// Product card dùng ở mọi nơi có danh sách sách (docs/product.md mục 2).
export default function BookCard({ book }) {
  const sold = !book.available;
  return (
    <Link to={`/book/${book.slug}`} className={`card${sold ? ' card--sold' : ''}`}>
      <div className="card__media">
        <BookImage src={book.cover} title={book.title} />
        <ConditionBadge condition={book.condition} />
        {sold ? <SoldBadge className="badge--corner" /> : isNewArrival(book) && <NewBadge className="badge--corner" />}
        <div className="card__overlay" aria-hidden="true">
          <span>Tình trạng: {book.condition} {conditionInfo(book.condition)?.icon}</span>
          <span>Thể loại: {book.categories.join(' · ')}</span>
          <span>Hàng: {sold ? 'Đã bán' : 'Còn 1 cuốn'}</span>
        </div>
      </div>
      <div className="card__body">
        <h3 className="card__title">{book.title}</h3>
        <p className="card__author">{book.author}</p>
        {book.flaw && !isTbd(book.flaw) && <p className="card__flaw">{book.flaw}</p>}
        <div className="card__price">
          <span className="price">{formatMoney(book.price)}</span>
          {book.coverPrice > book.price && <span className="price-old">{formatMoney(book.coverPrice)}</span>}
          {!sold && <span className="stock">Còn 1 cuốn</span>}
        </div>
      </div>
    </Link>
  );
}
