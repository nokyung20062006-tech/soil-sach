import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import BookCard from '../components/BookCard.jsx';
import { Icon } from '../components/ui.jsx';
import { booksByTitles, useBooks } from '../lib/books.js';
import { CATEGORIES, CONDITIONS, categoryByName } from '../lib/constants.js';
import { BookImage } from '../components/ui.jsx';
import { PostCard } from '../components/Community.jsx';
import { newestPosts, refreshCommunity, useCommunity } from '../lib/community.js';

// Nội dung các khối theo docs/product.md mục 4.
const NEW_ARRIVALS = ['Kiêu hãnh và định kiến', 'Trước ngày em đến', 'Rừng Na Uy', 'Nhà giả kim'];
const ROMANCE = ['Kiêu hãnh và định kiến', 'Trước ngày em đến', 'Rừng Na Uy', 'Tình yêu thời thổ tả', 'Cuốn theo chiều gió', 'Em sẽ đến cùng cơn mưa', 'Nhật ký Bridget Jones'];
const EXPLORE = [
  ['Và rồi chẳng còn ai', 'Văn học kinh điển'],
  ['Nhà giả kim', 'Giả tưởng'],
  ['Mắt biếc', 'Văn học Việt Nam'],
  ['Totto-chan bên cửa sổ', 'Thiếu nhi'],
  ['Dám bị ghét', 'Kỹ năng sống'],
];

function ScrollRow({ books }) {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div style={{ position: 'relative' }}>
      <div className="row-scroll" ref={ref}>
        {books.map((b) => <BookCard key={b.id} book={b} />)}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
        <button className="icon-btn" style={{ border: '1px solid var(--warm-sand)' }} aria-label="Trượt sang trái" onClick={() => scroll(-1)}><Icon name="chevron-left" /></button>
        <button className="icon-btn" style={{ border: '1px solid var(--warm-sand)' }} aria-label="Trượt sang phải" onClick={() => scroll(1)}><Icon name="chevron-right" /></button>
      </div>
    </div>
  );
}

export default function Home() {
  const books = useBooks();
  const { posts } = useCommunity();
  useEffect(() => {
    refreshCommunity();
  }, []);
  return (
    <>
      {/* 1. Banner chính */}
      <section className="hero">
        <div className="container hero__inner hero__inner--split">
          <div className="hero__copy">
            <h1>Mỗi trang sách cũ, <br/> một chân trời mới</h1>
            <p>Sách cũ được tuyển chọn, chụp ảnh thật và mô tả rõ tình trạng.</p>
            <Link to="/tat-ca-sach" className="btn btn--primary">Khám phá sách</Link>
          </div>
          <div className="hero__media">
            <img src="/home-page.jpg" alt="Kệ sách cũ và không gian xanh tại Soil Sách" width={518} height={360} />
          </div>
        </div>
      </section>

      {/* 1A. Bạn có biết? */}
      <section className="section section--sand">
        <div className="container">
          <div className="did-you-know__head">
            <h2>Bạn có biết?</h2>
            <span className="did-you-know__line" aria-hidden="true" />
            <span className="did-you-know__brand">SÁCH CŨ, CHUYỆN MỚI.</span>
          </div>
          <div className="did-you-know__grid">
            <div className="did-you-know__item">
              <div className="did-you-know__num">7,77 triệu tấn</div>
              <p className="did-you-know__label">giấy tiêu dùng năm 2025</p>
              <p className="did-you-know__desc">Tăng 10,8% so với năm 2024. Mỗi cuốn sách in mới đều góp vào con số này.</p>
            </div>
            <div className="did-you-know__item">
              <div className="did-you-know__num">~50.000</div>
              <p className="did-you-know__label">đầu sách xuất bản mỗi năm</p>
              <p className="did-you-know__desc">Năm 2024 bình quân gần 6 bản sách trên đầu người. Sách còn quý, đừng để nằm im trên kệ.</p>
            </div>
            <div className="did-you-know__item">
              <div className="did-you-know__num">3–7 kg CO<sub>2</sub></div>
              <p className="did-you-know__label">ước tính cho mỗi cuốn sách in</p>
              <p className="did-you-know__desc">Trao một cuốn sách cũ cho người đọc mới là tiết kiệm được phần phát thải đó.</p>
            </div>
          </div>
          <p className="did-you-know__source">
            Nguồn: Tạp chí Công Thương, VOV, Tuổi Trẻ, Penguin US. Mức carbon là ước tính chung của ngành, không phải số đo riêng cho Việt Nam.
          </p>
        </div>
      </section>

      {/* 2. Danh mục nổi bật */}
      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Danh mục nổi bật</h2></div>
          <div className="chips">
            {CATEGORIES.map((c) => <Link key={c.slug} to={`/${c.slug}`} className="chip">{c.name}</Link>)}
            <Link to="/tat-ca-sach" className="chip" style={{ borderColor: 'var(--burgundy)', color: 'var(--burgundy)' }}>Xem tất cả sách →</Link>
          </div>
        </div>
      </section>

      {/* 3. Mới lên kệ */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <div><h2>Mới lên kệ</h2><p className="muted">Vừa lên kệ tuần này</p></div>
            <Link to="/tat-ca-sach?sap-xep=moi">Xem tất cả</Link>
          </div>
          <ScrollRow books={booksByTitles(NEW_ARRIVALS)} />
        </div>
      </section>

      {/* 4. Tình cảm – khối chủ lực */}
      <section className="section section--sand">
        <div className="container">
          <div className="section-head">
            <div><h2>Tình cảm</h2><p className="muted">{categoryByName('Tình cảm').description}</p></div>
            <Link to="/tinh-cam">Xem thêm sách Tình cảm</Link>
          </div>
          <ScrollRow books={booksByTitles(ROMANCE)} />
        </div>
      </section>

      {/* 5. Khám phá thể loại khác – lưới 2×3 */}
      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Khám phá thể loại khác</h2></div>
          <div className="explore-grid">
            {EXPLORE.map(([title, cat]) => {
              const b = booksByTitles([title])[0];
              if (!b) return null;
              return (
                <Link key={title} to={`/book/${b.slug}`} className="explore-item">
                  <BookImage src={b.cover} title={b.title} />
                  <div>
                    <span className="small muted">{cat}</span>
                    <h3 style={{ margin: '4px 0' }}>{b.title}</h3>
                    <span className="small muted">{b.author}</span>
                  </div>
                </Link>
              );
            })}
            <Link to="/tat-ca-sach" className="explore-item explore-item--all">
              <h3 style={{ margin: 0 }}>Xem tất cả {books.length} cuốn →</h3>
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Cách Soil Sách mô tả tình trạng */}
      <section className="section section--sand">
        <div className="container">
          <div className="section-head">
            <h2>Cách Soil Sách mô tả tình trạng</h2>
            <Link to="/dieu-khoan#tinh-trang-sach">Xem cách chúng mình chấm tình trạng</Link>
          </div>
          <div className="info-grid info-grid--4">
            {CONDITIONS.map((c) => (
              <div key={c.name} className="info-box">
                <div className="cond-dots" aria-hidden="true">{c.icon}</div>
                <h3>{c.name}</h3>
                <p className="muted small" style={{ margin: 0 }}>{c.meaning}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Vì sao mua ở Soil Sách */}
      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Vì sao mua ở Soil Sách</h2></div>
          <div className="info-grid info-grid--3">
            {[['camera', 'Ảnh thật từng cuốn'], ['check', 'Tình trạng ghi rõ từng lỗi'], ['shield', 'Hỗ trợ nếu sách khác mô tả']].map(([icon, text]) => (
              <div key={text} className="why-item">
                <span className="why-item__icon"><Icon name={icon} /></span>
                <h3 style={{ margin: 0 }}>{text}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Bán lại sách – 3 lợi ích theo docs/page-specs.md mục 1.4 */}
      <section className="section section--sand">
        <div className="container sell-block">
          <div className="sell-block__copy">
            <h2>Bán lại sách cũ cho Soil Sách</h2>
            <ul className="muted">
              <li>Nhận Điểm Xanh để mua sách mới</li>
              <li>Quy trình rõ ràng từng bước</li>
              <li>Sách được kiểm tra tình trạng trước khi nhận giá</li>
            </ul>
            <Link to="/ban-lai-sach" className="btn btn--primary">Gửi sách bán lại</Link>
          </div>
          <div className="hero__media">
            <img src="/soil-booth.jpg" alt="Quầy trao đổi và thu nhận sách cũ của Soil Sách" width={602} height={451} loading="lazy" />
          </div>
        </div>
      </section>

      {/* 10. Cộng đồng – 3 bài mới nhất, card rút gọn (docs/product.md mục 4, khối 10) */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>Cộng đồng Soil Sách</h2>
            <Link to="/cong-dong" className="btn btn--small">Xem cộng đồng</Link>
          </div>
          <div className="post-row">
            {newestPosts(posts, 3).map((p) => <PostCard key={p.id} post={p} compact />)}
          </div>
        </div>
      </section>
    </>
  );
}
