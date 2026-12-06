import { Link } from 'react-router-dom';
import { Icon, RichText } from '../components/ui.jsx';

// Về chúng tôi – nội dung nguyên văn từ docs/pa.md mục 6.
const NAME_MEANING =
  'Trước khi có một tán cây rợp bóng, luôn cần một lớp đất màu mỡ âm thầm nuôi dưỡng bộ rễ. Với **Soil Sách**, mỗi cuốn sách cũ không bao giờ là điểm kết thúc — mà chính là lớp **đất lành (soil)** giàu dinh dưỡng để ươm mầm cho những hành trình đọc mới. Thay vì để sách cũ nằm yên phủ bụi, chúng mình chọn cách giữ sách ở lại và tiếp tục hành trình của nó. Tại **Soil Sách**, từng cuốn sách đã qua tay người đọc trước được nâng niu, làm sạch và chờ đợi người chủ tiếp theo. **Soil** là đất — cội nguồn của sự sống. **Soil** cũng gợi nhắc đến **Soul** (tâm hồn) — thứ được bồi đắp qua từng trang chữ. Chọn một cuốn sách tại **Soil Sách** là bạn đang góp phần tái sử dụng sách thay vì sản xuất thêm, và tự bồi đắp thêm một khoảng bình yên cho tâm hồn mình.';

const VALUES = [
  ['leaf', 'Trao đời sống mới cho sách', 'Giúp sách cũ tiếp tục được đọc, được trân trọng và đến với nhiều người hơn.'],
  ['open-book', 'Đọc sách dễ tiếp cận', 'Mang đến thêm lựa chọn sách đã qua sử dụng với nhiều thể loại và mức giá.'],
  ['chat', 'Chia sẻ câu chuyện', 'Khuyến khích người đọc viết đánh giá và giới thiệu những cuốn sách mình yêu thích.'],
  ['recycle', 'Tiêu dùng có ý thức', 'Khuyến khích tái sử dụng sách, góp phần kéo dài vòng đời của mỗi cuốn sách.'],
];

const BUYER_STEPS = [
  ['Khám phá sách', 'Tìm kiếm theo tên sách, tác giả hoặc 6 danh mục: Tình cảm, Văn học kinh điển, Giả tưởng, Văn học Việt Nam, Thiếu nhi, Kỹ năng sống.'],
  ['Tìm hiểu sản phẩm', 'Xem ảnh bìa, mô tả, tình trạng và giá bán của từng cuốn.'],
  ['Đặt mua', 'Thêm sách vào giỏ hàng, điền thông tin giao nhận và thanh toán.'],
  ['Theo dõi đơn hàng', 'Kiểm tra trạng thái xử lý và giao hàng.'],
];

const SELLER_STEPS = [
  ['Gửi thông tin sách', 'Điền tên sách, tình trạng và hình ảnh theo biểu mẫu.'],
  ['Chờ xét duyệt và báo giá', 'Soil Sách xem xét thông tin, tình trạng sách và gửi đề xuất thu mua gồm giá và điểm Xanh.'],
  ['Chấp nhận hoặc từ chối', 'Người bán có thể đồng ý hoặc từ chối đề xuất.'],
  ['Gửi sách', 'Gửi qua đơn vị vận chuyển hoặc mang đến điểm hẹn, theo hình thức đã chọn.'],
  ['Hoàn tất', 'Soil Sách kiểm tra sách và cộng điểm Xanh vào tài khoản.'],
];

function Steps({ title, steps, cta }) {
  return (
    <div className="info-box">
      <h3 style={{ fontSize: '1.2rem', marginBottom: 14 }}>{title}</h3>
      <ol className="steps">
        {steps.map(([name, text], i) => (
          <li key={name}>
            <span className="steps__num">{i + 1}</span>
            <div><strong>{name}:</strong> {text}</div>
          </li>
        ))}
      </ol>
      {cta}
    </div>
  );
}

export default function About() {
  return (
    <>
      {/* A. Ảnh bìa giới thiệu thương hiệu – placeholder banner */}
      <section className="hero">
        <div className="container hero__inner">
          <p className="small muted" style={{ margin: '0 0 8px' }}>Về chúng tôi</p>
          <h1 style={{ marginBottom: 4 }}>Soil Sách</h1>
          <p style={{ fontFamily: 'var(--font-heading)', fontSize: '1.4rem', color: 'var(--olive-text)', margin: '0 0 16px' }}>Sách cũ, chuyện mới.</p>
          <p>Mỗi cuốn sách cũ đều có một hành trình phía sau và còn nhiều câu chuyện đang chờ được viết tiếp. Hãy cùng Soil Sách tìm cho sách một người đọc mới nhé.</p>
        </div>
        <span className="hero__label">Ảnh sẽ cập nhật</span>
      </section>

      {/* B. Ý nghĩa tên gọi */}
      <section className="section">
        <div className="container about-text">
          <h2>Nơi những cuốn sách cũ hóa thành đất lành</h2>
          <p><RichText text={NAME_MEANING} /></p>
          {/* [TBD: slot số liệu tác động, mặc định ẩn – chỉ hiện khi có số đã xác minh] */}
        </div>
      </section>

      {/* C. Sứ mệnh */}
      <section className="section section--sand">
        <div className="container about-text">
          <h2>Để sách cũ tiếp tục nuôi dưỡng những hành trình mới</h2>
          <p>Soil Sách mong muốn tạo ra một không gian mua bán sách đã qua sử dụng thuận tiện và thân thiện, nơi những cuốn sách vẫn còn giá trị có thể tìm thấy người đọc tiếp theo. Qua đó, chúng mình khuyến khích văn hóa đọc, chia sẻ tri thức và thói quen tái sử dụng sách.</p>
        </div>
      </section>

      {/* D. Giá trị cốt lõi */}
      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Giá trị cốt lõi</h2></div>
          <div className="info-grid info-grid--4">
            {VALUES.map(([icon, title, text]) => (
              <div key={title} className="info-box">
                <span className="why-item__icon" style={{ marginBottom: 10 }}><Icon name={icon} /></span>
                <h3>{title}</h3>
                <p className="small muted" style={{ margin: 0 }}>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* E. Soil Sách hoạt động như thế nào? */}
      <section className="section section--sand">
        <div className="container">
          <div className="section-head"><h2>Soil Sách hoạt động như thế nào?</h2></div>
          <div className="info-grid info-grid--2">
            <Steps title="Dành cho người mua" steps={BUYER_STEPS} cta={<Link to="/tat-ca-sach" className="btn btn--small" style={{ marginTop: 16 }}>Khám phá sách</Link>} />
            <Steps title="Dành cho người muốn bán lại sách" steps={SELLER_STEPS} cta={<Link to="/ban-lai-sach" className="btn btn--small" style={{ marginTop: 16 }}>Bán lại sách</Link>} />
          </div>
        </div>
      </section>

      {/* F. Chia sẻ cảm nhận */}
      <section className="section">
        <div className="container about-text">
          <h2>Mỗi người đọc đều có một câu chuyện để chia sẻ</h2>
          <p>Sau mỗi cuốn sách là một góc nhìn riêng. Soil Sách mong muốn trở thành nơi bạn chia sẻ cảm nhận, đọc những đánh giá của người đọc khác và tìm thấy cuốn sách tiếp theo.</p>
          <div className="cta-row" style={{ margin: 0 }}>
            <Link to="/tat-ca-sach" className="btn btn--primary">Khám phá sách</Link>
            <Link to="/tat-ca-sach" className="btn">Viết đánh giá</Link>
          </div>
        </div>
      </section>

      {/* G. Biểu ngữ cuối trang */}
      <section className="about-banner">
        <div className="container">
          <h2>Sách cũ, chuyện mới</h2>
          <p>Chọn một cuốn sách cũ, mở ra một câu chuyện mới và góp thêm một mầm xanh cho hành trình đọc.</p>
          <Link to="/tat-ca-sach" className="btn btn--primary">Khám phá sách ngay</Link>
        </div>
      </section>

      {/* 6.3. Thông tin dự án */}
      <div className="container">
        <p className="small muted" style={{ textAlign: 'center', margin: '24px auto 0', maxWidth: '70ch' }}>
          Soil Sách là website bán sách đã qua sử dụng được xây dựng trong khuôn khổ dự án nhóm Soil Sách – môn Thương mại điện tử, Trường Đại học Ngoại thương, Phân hiệu TP. Hồ Chí Minh.
        </p>
      </div>
    </>
  );
}
