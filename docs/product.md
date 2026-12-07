# **SOIL SÁCH – NỘI DUNG VÀ ĐẶC TẢ: TRANG CHỦ, DANH MỤC, CHI TIẾT SÁCH, ĐĂNG NHẬP**

**Phạm vi (file Product):** Giao diện Đăng nhập / Đăng ký, Trang chủ, Trang danh mục, Trang Tất cả sách, Trang chi tiết sách (PDP), bản đồ điều hướng.

**Các file còn lại cùng bộ (đã đồng bộ với file này):** file PA (Giỏ hàng, Thanh toán, Đặt hàng thành công, Theo dõi đơn hàng, Điều khoản, Về chúng tôi) và file Page Specs (Thu mua sách, Liên hệ, Cộng đồng, Hồ sơ người dùng).

**Phạm vi kỹ thuật:** Dự án làm bằng React thuần, không dùng Wix. Dữ liệu sách lấy từ `data/books.json`. Giỏ hàng, đơn hàng, Điểm Xanh và tài khoản demo lưu bằng localStorage. Mọi chức năng thanh toán (COD, chuyển khoản VietQR, MoMo) và đăng nhập Google/Facebook chỉ được mô phỏng cho demo và phải có nhãn "Demo".

**Quy ước TBD:** Nội dung còn chờ xác nhận được viết dạng `[TBD: ...]`. Khi chốt, thay bằng nội dung thật và xóa marker. Trước khi demo, tìm chuỗi `TBD` để chắc không còn sót. Danh sách tổng hợp nằm ở mục 10.

**Lưu ý:** Phần 1 (Tổng quan, insight) không nằm trong bản đồng bộ này, nên giữ nguyên phần 1 cũ và thay các mục 2 đến 9 dưới đây. Tên sách, giá, tình trạng ở các bảng dữ liệu là dữ liệu minh họa để demo, nhóm thay bằng file CSV đã chốt trước khi coi là chính thức.

---

## **2. Quy tắc chung của website**

**Tên thương hiệu:** viết **Soil Sách** trong mọi nội dung hiển thị (chữ S hoa ở cả hai từ). Logo dạng chữ thường "soil sách" chỉ là kiểu chữ của logo, không phải cách viết trong câu. Slogan: **Sách cũ, chuyện mới.** Không dùng tên thương hiệu nào khác.

**Màu:**

| Vai trò | Màu |
| :---- | :---- |
| Nền trang | Paper Cream `#F5F1E9` |
| Card, section phụ | Soft Sand `#EAE3D8` (storefront) |
| Viền, ô nhập, đường kẻ | Warm Sand `#D9D1C5` |
| Chữ chính | Warm Ink `#24231F` |
| Chữ phụ, chú thích, placeholder | `#68645E` (Muted Gray đậm, đạt 4,6:1 trên Soft Sand). Muted Gray gốc `#77736C` chỉ dùng cho icon, đường kẻ, trạng thái vô hiệu, không dùng cho chữ |
| Nút chính (CTA), giá bán, link | Burgundy `#762F3D` |
| Badge tình trạng, badge nền Olive | Olive đậm `#5F6249`, chữ kem (5,6:1) |
| Chữ nằm trên nền Olive nhạt (chữ tích cực như "Còn hàng", "Đã giao") | Olive đậm `#4B4E39` |
| Icon, viền, thanh tiến trình, cột biểu đồ màu tích cực | Olive gốc `#74775D` (không dùng cho chữ nhỏ) |

Nền Paper Cream với card Soft Sand.

**Font:**
- Tiêu đề Fraunces 500–600; nội dung và nút Open Sans.
- Kiểm tra hiển thị đủ dấu ă â ê ô ơ ư đ (subset tiếng Việt) trước khi chốt.

**Điểm ngắt giao diện (một bộ cho cả site):** desktop từ 1024px; tablet 640 đến 1023px; điện thoại dưới 640px. Lưới sách: 4 cột desktop, 3 cột tablet, 2 cột điện thoại. Lề trang 24px desktop, 16px điện thoại; khoảng cách giữa card 16–24px.

**Cách ghi tiền:** số có dấu chấm phân cách hàng nghìn, đơn vị "đ" đặt sau số, ví dụ **55.000đ**. Dùng thống nhất trên mọi trang.

**Cách ghi ngày:** DD/MM/YYYY, giờ 24 giờ (ví dụ 05/12/2026 14:30).

**Tên trang trên menu và nút:** Trang chủ · **Tất cả sách** · Danh mục · **Bán lại sách cũ** · **Cộng đồng** · **Về chúng tôi**. Footer thêm Liên hệ. Không dùng "Cửa hàng" hay "Giới thiệu". Tên "Cộng đồng" chưa chốt (xem mục 11).

**Nhãn khi sách không còn:** **"ĐÃ BÁN"**, hiện trên mọi trang có danh sách sách, trang chi tiết và giỏ hàng.

**Thang tình trạng (4 mức, luôn hiển thị bằng chữ + icon, không chỉ bằng màu):**

| Mức | Icon | Ý nghĩa |
| :---- | :---- | :---- |
| Như mới | ●●●● | Gần như không có lỗi đáng kể |
| Tốt | ●●●○ | Dấu hiệu sử dụng nhẹ, hơi ố hoặc xước nhẹ |
| Khá | ●●○○ | Nhiều dấu hiệu sử dụng nhưng vẫn đọc được |
| Cũ | ●○○○ | Lỗi nhìn rõ: ố vàng, gạch chân, trầy bìa |

Bốn mức và định nghĩa này dùng lại nguyên văn ở Giỏ hàng và Điều khoản.

**Mã sách (SKU):** dạng **SOIL-001** đến **SOIL-015**, đồng nhất với file dữ liệu.

**Một cuốn, một bản:** mỗi đầu sách cũ chỉ có đúng 1 cuốn ("Còn 1 cuốn duy nhất"), nên toàn site không có nút tăng/giảm số lượng.

**Danh mục sách (6 danh mục):** Tình cảm · Văn học kinh điển · Giả tưởng · Văn học Việt Nam · Thiếu nhi · Kỹ năng sống. Một cuốn có thể thuộc nhiều danh mục.

**Phương thức thanh toán (một danh sách cho cả site, đều là Demo):** Thanh toán khi nhận hàng (COD) · Chuyển khoản ngân hàng (quét mã VietQR) · Ví MoMo. Không có thẻ tín dụng.

**Vận chuyển:** một phương thức "Giao hàng tiêu chuẩn", phí đồng giá **25.000đ** [TBD: chốt phí ship chính thức]. Nhóm đổi một con số duy nhất, đổi ở đâu thì đổi cả bộ (hằng số `SHIPPING_FEE` trong code và mọi file). Sách được gửi đi trong 1–2 ngày làm việc.

**Ảnh placeholder (quy tắc chung cho mọi chỗ có ảnh):**
- Khi chưa có ảnh thật, hiện khối placeholder: nền Soft Sand `#EAE3D8`, tên sách in Fraunces ở giữa, tỷ lệ 2:3 (riêng banner và ảnh giới thiệu theo kích thước ghi trong mục liên quan), bo góc 4px, nhãn nhỏ "Ảnh bìa" hoặc "Ảnh sẽ cập nhật" bằng chữ phụ `#68645E`.
- Dùng cùng một component cho mọi nơi. Đường dẫn ảnh thật lưu ở `books.json`: trường `cover` (ảnh bìa) và `photos` (mảng tối đa 8 ảnh: bìa trước, bìa sau, gáy, ruột, vết hư). Khi trường trống thì hiện placeholder.
- Không dùng ảnh bìa của nhà xuất bản hay trang bán khác làm ảnh demo. Ảnh thật do nhóm chụp và thêm sau.
- Các chỗ có ảnh: thẻ sách (card), gallery trang chi tiết, thumbnail trong giỏ/thanh toán/đơn hàng/theo dõi, ảnh nền banner trang chủ, ảnh giới thiệu trang Về chúng tôi, ảnh khách tải lên trong đánh giá.
- Hình minh họa không phải ảnh sách (giỏ trống, trang trống, empty state) cũng dùng placeholder dạng khối có icon outline, không cần vẽ minh họa.

**Product card (dùng ở mọi nơi có danh sách sách):**

| Vị trí | Nội dung |
| :---- | :---- |
| Ảnh | Ảnh bìa (hoặc placeholder), tỷ lệ 2:3, nền Soft Sand, bo góc 4px |
| Góc trên trái ảnh | Badge tình trạng (ví dụ "Tốt") |
| Góc trên phải ảnh | Nhãn "Mới lên kệ" (14 ngày đầu) hoặc "ĐÃ BÁN" |
| Dưới ảnh | Tên sách (Fraunces, tối đa 2 dòng), tác giả (chữ phụ) |
| Một dòng lỗi nổi bật | Ví dụ "Ố vàng nhẹ ở mép trang" (luôn hiện, 1 dòng, để dùng được trên điện thoại) |
| Giá | Giá bán (Burgundy, đậm), giá bìa gạch ngang (xám), "Còn 1 cuốn" |

Hiệu ứng rê chuột (desktop): lớp phủ Warm Ink độ mờ 85% hiện trên ảnh trong 150ms, đúng 3 dòng chữ kem:
- Tình trạng: Tốt (kèm icon ●●●○)
- Thể loại: Tình cảm · Văn học kinh điển
- Hàng: Còn 1 cuốn

Ví dụ cuốn #1: "Tình trạng: Tốt ●●●○ / Thể loại: Tình cảm · Văn học kinh điển / Còn 1 cuốn". Toàn bộ thẻ (kể cả khi lớp phủ hiện) bấm được và dẫn tới trang chi tiết sách.

Điện thoại không có hover: badge tình trạng và dòng lỗi nổi bật luôn hiện; chạm vào card thì mở trang chi tiết. Không dùng hiệu ứng chạm-để-lật.

Khi sách đã bán: ảnh phủ lớp mờ và nhãn "ĐÃ BÁN", không có nút thêm giỏ, card vẫn bấm vào được để xem thông tin.

---

## **3. Giao diện Đăng nhập / Đăng ký**

**Cách vào:**
1. Biểu tượng người ở góc phải header.
2. Khi bấm "Lưu vào yêu thích" mà chưa đăng nhập.
3. Khi vào trang Tài khoản hoặc Đơn hàng của tôi.
4. Khi bấm "Viết đánh giá" trên trang chi tiết sách mà chưa đăng nhập.
5. Khi ở bước Thanh toán, dòng nhắc "Đăng nhập để dùng Điểm Xanh".

Đăng nhập là tùy chọn: khách vẫn mua được mà không cần tài khoản (thanh toán dạng khách). Chỉ các việc sau cần đăng nhập: dùng Điểm Xanh, lưu sách yêu thích, viết đánh giá, xem Đơn hàng của tôi, bán lại sách, viết bài và bình luận trong Cộng đồng.

**Hình thức:** cửa sổ nổi (modal) ở giữa màn hình, rộng 420px trên desktop, toàn màn hình trên điện thoại. Nền Paper Cream, viền Warm Sand, nút đóng (X) góc trên phải. Dưới modal có thể thêm hình minh họa kệ sách (tùy chọn, dùng placeholder).

**Màn Đăng nhập (từ trên xuống):**
- Logo nhỏ Soil Sách.
- Tiêu đề: "Chào mừng bạn trở lại" (Fraunces).
- Dòng phụ: "Đăng nhập để lưu sách yêu thích, dùng Điểm Xanh và theo dõi đơn hàng."
- Nút "Tiếp tục với Google" (viền Warm Sand, nền trắng kem, logo Google đúng quy chuẩn thương hiệu). Bản demo: bấm sẽ đăng nhập bằng tài khoản demo, không gọi Google thật.
- Nút "Tiếp tục với Facebook" (cùng kiểu, logo Facebook). Bản demo: mô phỏng như Google.
- Đường kẻ với chữ "hoặc".
- Ô Email (placeholder "Email của bạn").
- Ô Mật khẩu (nút hiện/ẩn mật khẩu), link "Quên mật khẩu?" nằm bên phải.
- Nút "Đăng nhập" (Burgundy, chữ kem, rộng hết modal).
- Cuối modal: "Chưa có tài khoản? Đăng ký".

**Màn Đăng ký:** cùng khung. Tiêu đề "Tạo tài khoản Soil Sách". Hai nút Google/Facebook giống trên. Ô: Họ và tên, Email, Mật khẩu (ít nhất 8 ký tự, hiện gợi ý ngay dưới ô). Ô tick "Mình đồng ý với Điều khoản sử dụng và Chính sách bảo mật" (bắt buộc, link mở tab mới, dẫn tới trang Điều khoản và Điều kiện). Nút "Tạo tài khoản". Cuối: "Đã có tài khoản? Đăng nhập".

**Màn Quên mật khẩu:** ô Email + nút "Gửi liên kết đặt lại mật khẩu"; sau khi gửi hiện "Mình đã gửi email cho bạn. Kiểm tra cả hộp thư rác nhé." (Bản demo: không gửi email thật, ghi rõ "Demo".)

**Trạng thái và thông báo lỗi:**

| Tình huống | Thông báo |
| :---- | :---- |
| Email sai định dạng | "Email chưa đúng định dạng." |
| Sai mật khẩu | "Email hoặc mật khẩu chưa đúng. Thử lại hoặc đặt lại mật khẩu." |
| Email đã đăng ký | "Email này đã có tài khoản. Bạn muốn đăng nhập?" |
| Mật khẩu ngắn | "Mật khẩu cần ít nhất 8 ký tự." |
| Đăng nhập Google/Facebook thất bại hoặc bị hủy | "Chưa đăng nhập được. Bạn thử lại hoặc dùng email nhé." |

Ô lỗi: viền Burgundy + chữ lỗi bên dưới (không chỉ đổi màu). Nút hiện trạng thái đang tải khi chờ.

**Sau khi đăng nhập:** quay lại đúng trang khách đang xem (hoặc làm tiếp hành động đang dở: yêu thích, viết đánh giá, thanh toán). Header đổi biểu tượng thành ảnh đại diện, mở menu: Hồ sơ của tôi, Điểm Xanh (hiện số dư), Đơn hàng của tôi, Bán lại sách, Bài đăng của tôi, Sách yêu thích, Địa chỉ giao hàng, Bảo mật, Đăng xuất. Chi tiết xem Page Specs mục 4.4.

**Dữ liệu tài khoản:** chỉ thu họ tên và email. Mật khẩu demo chỉ lưu để mô phỏng, không dùng cho mục đích thật.

---

## **4. Trang chủ**

**Cách vào:** gõ địa chỉ web, bấm logo Soil Sách hoặc "Trang chủ" ở header.

**Header (cố định khi cuộn):** logo Soil Sách | Trang chủ | Tất cả sách | Danh mục (menu xổ xuống 6 danh mục) | Bán lại sách cũ | Cộng đồng | Về chúng tôi | biểu tượng tìm kiếm | biểu tượng người (đăng nhập) | giỏ hàng có số lượng (bấm → Giỏ hàng).

**Các khối, từ trên xuống** (mọi tên sách dưới đây đều bấm được và dẫn tới trang chi tiết của sách đó):

1. **Banner chính.** Tiêu đề "Mỗi cuốn sách, một hành trình tiếp theo." Dòng phụ: "Sách cũ được tuyển chọn, chụp ảnh thật và mô tả rõ tình trạng." Nút "Khám phá sách" → trang Tất cả sách. Ảnh nền: placeholder khối Soft Sand (kích thước banner ngang, ví dụ 1440 × 480px desktop), phủ nhẹ Paper Cream để chữ đủ tương phản. Thay bằng ảnh kệ sách thật khi có.
2. **Danh mục nổi bật** (chip tròn hoặc thẻ nhỏ, bấm → trang danh mục tương ứng): Tình cảm, Văn học kinh điển, Giả tưởng, Văn học Việt Nam, Thiếu nhi, Kỹ năng sống; nút "Xem tất cả sách" → Tất cả sách.
3. **Mới lên kệ** (hàng 4 card, có nút mũi tên trượt ngang): Kiêu hãnh và định kiến · Trước ngày em đến · Rừng Na Uy · Nhà giả kim. Tiêu đề phụ: "Vừa lên kệ tuần này". Nút "Xem tất cả" → Tất cả sách, sắp theo mới đăng.
4. **Tình cảm** (khối chủ lực, nền Soft Sand, 7 card): Kiêu hãnh và định kiến · Trước ngày em đến · Rừng Na Uy · Tình yêu thời thổ tả · Cuốn theo chiều gió · Em sẽ đến cùng cơn mưa · Nhật ký Bridget Jones. Nút "Xem thêm sách Tình cảm" → trang danh mục Tình cảm (hiển thị đủ 8 cuốn, gồm cả Mắt biếc).
5. **Khám phá thể loại khác** (lưới 2×3, mỗi danh mục một cuốn tiêu biểu): Và rồi chẳng còn ai (Văn học kinh điển) · Nhà giả kim (Giả tưởng) · Mắt biếc (Văn học Việt Nam) · Totto-chan bên cửa sổ (Thiếu nhi) · Dám bị ghét (Kỹ năng sống) · ô thứ sáu là thẻ chữ "Xem tất cả 15 cuốn" → Tất cả sách.
6. **Cách Soil Sách mô tả tình trạng:** 4 ô nhỏ giải thích Như mới, Tốt, Khá, Cũ (icon ●●●● ... + một câu lấy từ thang tình trạng ở mục 2). Link "Xem cách chúng mình chấm tình trạng".
7. **Vì sao mua ở Soil Sách:** 3 ý ngắn có icon Olive: "Ảnh thật từng cuốn", "Tình trạng ghi rõ từng lỗi", "Hỗ trợ nếu sách khác mô tả".
8. **Bán lại sách:** khối "Bán lại sách cũ cho Soil Sách", 3 lợi ích ngắn và nút "Gửi sách bán lại" → trang Bán lại sách (Page Specs mục 1). Khối này đặt ngay sau "Vì sao mua ở Soil Sách".
9. **Giai đoạn 2:** khối "Chưa tìm thấy cuốn bạn cần? Gửi yêu cầu tìm sách". (Ngoài phạm vi bản demo, không làm trong đợt này.)
10. **Cộng đồng:** tiêu đề "Cộng đồng Soil Sách", 3 bài đăng mới nhất (card rút gọn) và nút "Xem cộng đồng" → trang Cộng đồng (Page Specs mục 3). Khối này nằm trước footer.
11. **Footer:** liên hệ [TBD: email, Zalo, hotline] và nút "Liên hệ" → trang Liên hệ (Page Specs mục 2), chính sách đổi trả, vận chuyển, Điều khoản và Điều kiện, Về chúng tôi, Bán lại sách cũ, Cộng đồng, Theo dõi đơn hàng, mạng xã hội [TBD: link Facebook, TikTok].

---

## **5. Trang danh mục**

**Cách vào:** (1) chip danh mục ở trang chủ, (2) menu "Danh mục" ở header, (3) bấm tên danh mục ở breadcrumb trên trang chi tiết sách, (4) nút "Xem tất cả sách" rồi chọn chip danh mục.

**Mẫu chung cho mọi danh mục:**
- Breadcrumb: Trang chủ > Danh mục > [Tên danh mục].
- Banner thấp (cao khoảng 160px): tên danh mục (H1) + 1 câu mô tả + số sách ("8 cuốn sách").
- Cột lọc bên trái (desktop) hoặc nút "Lọc" mở ngăn kéo (điện thoại): Danh mục, Tình trạng, Khoảng giá, Tác giả. Bản demo có sẵn đủ bốn bộ lọc, lọc chạy trên dữ liệu trong `books.json`.
- Sắp xếp: Mới lên kệ (mặc định), Giá tăng dần, Giá giảm dần.
- Lưới product card (4/3/2 cột). Mọi card bấm được → trang chi tiết sách.
- Trạng thái rỗng: "Danh mục này đang chờ sách mới. Gửi yêu cầu tìm sách cho Soil Sách nhé." (Nút gửi yêu cầu nằm ở giai đoạn 2, bản demo chỉ hiện dòng chữ.)

**Nội dung từng danh mục:**

| Danh mục (đường dẫn) | Mô tả 1 câu | Sách trong danh mục |
| :---- | :---- | :---- |
| Tình cảm (/tinh-cam) | Những chuyện tình dịu dàng, day dứt và khó quên. | 8: Kiêu hãnh và định kiến; Trước ngày em đến; Rừng Na Uy; Tình yêu thời thổ tả; Cuốn theo chiều gió; Em sẽ đến cùng cơn mưa; Nhật ký Bridget Jones; Mắt biếc |
| Văn học kinh điển (/van-hoc-kinh-dien) | Những cuốn đã đi cùng người đọc qua nhiều thế hệ. | 5: Kiêu hãnh và định kiến; Tình yêu thời thổ tả; Cuốn theo chiều gió; Nhà giả kim; Và rồi chẳng còn ai |
| Giả tưởng (/gia-tuong) | Nơi điều kỳ diệu bước vào đời thường. | 2: Em sẽ đến cùng cơn mưa; Nhà giả kim |
| Văn học Việt Nam (/van-hoc-viet-nam) | Truyện dài, tản văn của tác giả Việt. | 1: Mắt biếc |
| Thiếu nhi (/thieu-nhi) | Sách cho trẻ và tuổi mới lớn. | 2: Thám tử lừng danh Conan – Tập 1; Totto-chan bên cửa sổ |
| Kỹ năng sống (/ky-nang-song) | Hiểu mình, hiểu người, học thêm mỗi ngày. | 3: Đắc nhân tâm; Dám bị ghét; English Grammar in Use |

Trang **Tất cả sách** (/tat-ca-sach) liệt kê đủ 15 cuốn, có thêm chip 6 danh mục ở đầu trang và cùng bộ lọc, sắp xếp như trên.

---

## **5A. Trang Tìm kiếm**

**Đường dẫn:** /tim-kiem?tu-khoa=[từ khóa]. Đường dẫn chỉ chứa từ khóa tìm kiếm, không chứa dữ liệu cá nhân.

**Cách vào:**
1. Biểu tượng kính lúp trên header: mở ô tìm kiếm ngay trên header. Nhấn Enter hoặc chọn một gợi ý để đi tiếp.
2. Ô "Tìm kiếm..." trong trang Tất cả sách (tìm trong phạm vi danh sách đang xem).

**Ô tìm kiếm:**
- Placeholder: "Tìm tên sách, tác giả hoặc mã SOIL-..."
- Gợi ý khi gõ từ 2 ký tự trở lên: tối đa 5 gợi ý, mỗi gợi ý có ảnh nhỏ, tên sách, tác giả. Bấm gợi ý mở trang chi tiết sách.
- Nút "×" để xóa từ khóa.
- Khi ô trống và chưa gõ gì: hiện "Tìm gần đây" (tối đa 5 từ khóa đã tìm, lưu trên trình duyệt, có nút "Xóa lịch sử"). Dưới đó là các chip danh mục.

**Phạm vi tìm kiếm:**
- Tìm trong: tên sách, tác giả, dịch giả, nhà xuất bản, mã sách (SOIL-001 đến SOIL-015).
- Không tìm trong: đánh giá, bài đăng cộng đồng, nội dung bình luận (ngoài phạm vi demo).
- Không phân biệt chữ hoa, chữ thường. Không phân biệt dấu: "nha gia kim" vẫn ra "Nhà giả kim". Tìm được một phần từ: "kieu hanh" ra "Kiêu hãnh và định kiến".

**Bố cục trang kết quả (từ trên xuống):**
1. Breadcrumb: Trang chủ > Tìm kiếm
2. Tiêu đề (H1): "Kết quả cho "[từ khóa]""
3. Dòng số lượng: "Tìm thấy N cuốn"
4. Bộ lọc và sắp xếp giống trang danh mục (mục 5): Danh mục, Tình trạng, Khoảng giá, Tác giả; sắp xếp Liên quan nhất (mặc định), Mới lên kệ, Giá tăng dần, Giá giảm dần
5. Lưới product card (4/3/2 cột) theo mục 2
6. Nếu có hơn 24 kết quả: nút "Xem thêm"

**Thứ tự kết quả mặc định (Liên quan nhất):** tên sách khớp đứng trước, sau đó tác giả khớp, sau đó khớp trong danh mục hoặc mã sách. Trong cùng nhóm, sách mới lên kệ đứng trước.

**Trạng thái:**
- Chưa có từ khóa: hiện ô tìm kiếm, "Tìm gần đây" và chip danh mục (như mô tả ở trên).
- Có từ khóa nhưng không có kết quả: "Không tìm thấy sách phù hợp với "[từ khóa]"." Dòng phụ: "Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc." Nút "Xem tất cả sách".
- Từ khóa chỉ có khoảng trắng: coi như chưa có từ khóa.
- Từ khóa có ký tự đặc biệt (dấu nháy, ký tự <, >): vẫn tìm bình thường, không báo lỗi, không hiển thị mã lạ.

**Quy tắc:**
- Từ khóa tối thiểu 1 ký tự, tối đa 100 ký tự. Cắt khoảng trắng đầu cuối.
- Sách đã bán vẫn hiện trong kết quả với nhãn "ĐÃ BÁN" và không có nút thêm giỏ (đúng quy tắc product card).
- Bấm card → trang chi tiết sách. Bấm chip danh mục → trang danh mục.
- Kết quả lấy từ `books.json` và dữ liệu đang có trên trình duyệt. Không gọi backend trong bản demo.

**Responsive:**
- Desktop và tablet: như mô tả.
- Điện thoại: ô tìm kiếm chiếm toàn bộ chiều rộng, bộ lọc mở bằng ngăn kéo như trang danh mục.

## **6. Trang chi tiết sách (PDP)**

**Cách vào:** bấm card sách ở trang chủ, trang danh mục, Tất cả sách, trang tìm kiếm, mục "Sách liên quan", hoặc từ giỏ hàng/đơn hàng. Mỗi cuốn có một địa chỉ riêng (ví dụ /book/kieu-hanh-va-dinh-kien).

**Bố cục desktop (2 cột):** cột trái gallery ảnh (rộng ~55%), cột phải thông tin (~45%); bên dưới là các khối thông tin chi tiết, đánh giá; cuối trang là sách liên quan. Điện thoại: một cột theo thứ tự ảnh → tên → tình trạng → giá → nút mua → chi tiết.

**Cột phải, từ trên xuống:**
1. Breadcrumb: Trang chủ > [Danh mục] > [Tên sách].
2. Tên sách (H1, Fraunces), tác giả (link, bấm xem các sách cùng tác giả).
3. Dòng meta: Danh mục · NXB · Năm XB (kèm thể loại phụ nếu có).
4. Khối tình trạng (nền Soft Sand, viền Warm Sand): badge mức độ + icon; checklist 5 dòng có đủ "Có/Không"; ghi chú của người bán.
5. Khối giá: giá bán lớn (Burgundy), giá bìa gạch ngang, % giảm, dòng "Lý do giá".
6. "Còn 1 cuốn duy nhất".
7. Nút **Mua ngay** (Burgundy, chữ kem) và **Thêm vào giỏ** (viền Burgundy). Nút trái tim "Lưu vào yêu thích" (cần đăng nhập). Không có ô chọn số lượng.
8. Dòng cam kết ngắn dưới nút: "Ảnh là ảnh thật của đúng cuốn bạn nhận." (Khi còn placeholder, dòng này ẩn đi hoặc đổi thành "Ảnh minh họa, sẽ cập nhật ảnh thật".)

**Khi bấm "Thêm vào giỏ":** hiện thông báo "Đã thêm sách vào giỏ hàng của bạn!" kèm hai lựa chọn "Tiếp tục mua sắm" và "Xem giỏ hàng"; số trên biểu tượng giỏ tăng lên. Nếu cuốn này đã có trong giỏ: "Cuốn này đã có trong giỏ của bạn rồi nhé." **Mua ngay** thêm cuốn vào giỏ rồi mở thẳng trang Thanh toán.

**Gallery ảnh (bắt buộc ít nhất 3, tối đa 8):** bìa trước, bìa sau, gáy, ruột, vết hư. Ảnh vết hư/ruột để ở vị trí thứ 2 để tận dụng khi rê chuột ở trang danh mục. Bấm ảnh để phóng to. Ảnh nhỏ (thumbnail) nằm bên dưới ảnh lớn. Khi chưa có ảnh thật: hiện đủ 3 ô placeholder theo mục 2, mỗi ô ghi nhãn tương ứng (ví dụ "Ảnh bìa trước").

**Khối thông tin sách (theo mẫu đối thủ, mở rộng cho sách dịch):**

| Trường | Hiển thị | Ghi chú nhập liệu |
| :---- | :---- | :---- |
| Tên sách, tác giả | Luôn | |
| Dịch giả | Nếu là sách dịch | Điền theo bản thật |
| Hiệu đính | Nếu có | |
| Nhà xuất bản | Luôn | Điền theo bản thật |
| Năm xuất bản | Luôn | Ghi cả "lần in" nếu biết |
| Số trang | Luôn | |
| Kích thước | Luôn | Ví dụ 13 x 20,5 cm |
| Loại bìa | Luôn | Bìa mềm / Bìa cứng |
| Số tập | Nếu nhiều tập | Ví dụ "2 tập" |
| Ngôn ngữ | Luôn | |
| ISBN | Nếu có | Lưu dạng chữ để không mất số 0 |
| Tên gốc | Nếu là sách dịch | Xem bảng dữ liệu cố định ở mục 8 |

**Khối tình trạng chuẩn hóa (mọi cuốn đều phải điền đủ):**
- Mức độ: Như mới / Tốt / Khá / Cũ
- Ố vàng: Không / Nhẹ / Nhiều
- Ghi chú, gạch chân: Không / Có
- Rách bìa: Không / Có
- Chữ in rõ ràng, không mất chữ: Có / Không
- Mất trang: Không / Có
- Ghi chú của người bán (1–2 câu)

**Khối chính sách:** Đổi trả ([TBD: xác nhận 3 ngày] nếu sách khác mô tả), Vận chuyển (đóng gói chống ẩm, gửi trong [TBD: xác nhận 1–2 ngày làm việc], phí đồng giá 25.000đ), Cam kết mô tả. Dạng thẻ gập hoặc 3 ô nhỏ.

**Khối "Đánh giá từ người đọc"** (nằm dưới khối chính sách, trên Sách liên quan):
- Tiêu đề "Đánh giá từ người đọc", điểm sao trung bình và số đánh giá; nếu chưa có: "Chưa có đánh giá nào. Bạn đọc xong cuốn này thì chia sẻ cảm nhận nhé."
- Hiện tối đa 3 đánh giá đã được duyệt (tên thành viên, số sao, nội dung, ảnh nếu có, nhãn "Đã mua tại Soil Sách" nếu thành viên đã mua), nút "Xem thêm đánh giá".
- Nút "Viết đánh giá" (Burgundy, cần đăng nhập; chưa đăng nhập thì mở modal đăng nhập). Form: chọn 1–5 sao, nội dung (tối thiểu 20 ký tự), tải tối đa 3 ảnh (tùy chọn). Dòng nhắc: "Hãy chia sẻ về nội dung sách và cảm nhận khi đọc. Tình trạng từng cuốn đã có phần mô tả riêng." Gửi xong hiện: "Cảm ơn bạn! Đánh giá đang chờ Soil Sách duyệt, Điểm Xanh sẽ được cộng sau khi duyệt."
- Đánh giá chỉ hiện sau khi Soil Sách duyệt. Đánh giá chỉ nằm trên trang chi tiết của từng cuốn. Bài đăng chung về sách, kệ sách và câu hỏi nằm ở trang Cộng đồng (Page Specs mục 3).

**Sách liên quan (4 card):** cùng danh mục hoặc cùng tác giả/bộ. Ví dụ ở cuốn Kiêu hãnh và định kiến: Trước ngày em đến, Rừng Na Uy, Tình yêu thời thổ tả, Cuốn theo chiều gió.

**Các trạng thái:**
- Còn hàng: hiện nút mua.
- Đã bán: nhãn "ĐÃ BÁN", ẩn nút mua, hiện nút "Gửi yêu cầu tìm cuốn tương tự" ở giai đoạn 2.
- Chưa đăng nhập bấm yêu thích hoặc viết đánh giá: mở modal đăng nhập.

**PDP mẫu hoàn chỉnh cho cuốn #1:** Kiêu hãnh và định kiến – Jane Austen · Tình cảm, Văn học kinh điển · [NXB] · [Năm XB]. Tình trạng: Tốt ●●●○. Ố vàng: Nhẹ. Gạch chân: Không. Rách bìa: Không. Chữ in rõ: Có. Mất trang: Không. Ghi chú: "Ố nhẹ ở mép trang, bìa còn đẹp." Giá bìa 110.000đ, giá bán 55.000đ, giảm 50%. Lý do giá: "Sách tình trạng tốt, bản phổ thông." Còn 1 cuốn duy nhất.

---

## **7. Bản đồ điều hướng (ai bấm vào đâu)**

| Từ | Bấm vào | Đến |
| :---- | :---- | :---- |
| Mọi trang | Logo | Trang chủ |
| Mọi trang | Biểu tượng người | Modal đăng nhập (hoặc menu tài khoản nếu đã đăng nhập) |
| Mọi trang | Biểu tượng giỏ hàng | Giỏ hàng |
| Mọi trang | Biểu tượng kính lúp | Ô tìm kiếm, sau đó Trang Tìm kiếm |
| Mọi trang | "Về chúng tôi" (header, footer) | Về chúng tôi |
| Footer | "Điều khoản và Điều kiện" | Điều khoản và Điều kiện |
| Footer, tài khoản | "Theo dõi đơn hàng" | Theo dõi đơn hàng |
| Header, footer, trang chủ | "Bán lại sách cũ" | Trang Bán lại sách (Page Specs mục 1) |
| Header, footer, trang chủ | "Cộng đồng" | Trang Cộng đồng (Page Specs mục 3) |
| Footer | "Liên hệ" | Trang Liên hệ (Page Specs mục 2) |
| Bài đăng, bình luận, menu tài khoản | Tên người đăng | Hồ sơ công khai /u/[tên-đăng-nhập] (Page Specs mục 4.3) |
| Trang chủ | Chip danh mục | Trang danh mục |
| Trang chủ | Nút "Khám phá sách" | Tất cả sách |
| Trang chủ | Card sách (tất cả khối) | PDP của cuốn đó |
| Trang danh mục, Tất cả sách | Card sách | PDP của cuốn đó |
| PDP | Breadcrumb danh mục | Trang danh mục |
| PDP | Tên tác giả | Danh sách sách cùng tác giả |
| PDP | Card "Sách liên quan" | PDP của cuốn đó |
| PDP | Thêm vào giỏ | Giỏ hàng (qua thông báo "Xem giỏ hàng") |
| PDP | Mua ngay | Thanh toán |
| PDP | Viết đánh giá, Lưu vào yêu thích | Form đánh giá, hoặc modal đăng nhập nếu chưa đăng nhập |

---

## **8. Bảng dữ liệu chuẩn của 15 cuốn (dùng chung cho Storefront và Giỏ hàng)**

Một cuốn một giá, một mã, một tình trạng. Giá và tình trạng của #1 và #8 là số đã chốt; các dòng còn lại là **dữ liệu demo**, nhóm thay bằng số trong file CSV đã chốt rồi mọi file dùng lại bảng này. Cột ảnh (`cover`, `photos`) để trống cho tới khi nhóm có ảnh thật; khi trống thì hiện placeholder theo mục 2.

| # | Mã sách | Tên sách | Tác giả | Danh mục | Tình trạng | Giá bìa | Giá bán | Còn hàng |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | SOIL-001 | Kiêu hãnh và định kiến | Jane Austen | Tình cảm, Văn học kinh điển | Tốt | 110.000đ | 55.000đ | Còn |
| 2 | SOIL-002 | Trước ngày em đến | Jojo Moyes | Tình cảm | Như mới | 135.000đ | 68.000đ | Còn |
| 3 | SOIL-003 | Rừng Na Uy | Haruki Murakami | Tình cảm | Tốt | 89.000đ | 68.000đ | Còn |
| 4 | SOIL-004 | Tình yêu thời thổ tả | Gabriel García Márquez | Tình cảm, Văn học kinh điển | Khá | 119.000đ | 60.000đ | Còn |
| 5 | SOIL-005 | Cuốn theo chiều gió | Margaret Mitchell | Tình cảm, Văn học kinh điển | Khá | 220.000đ | 110.000đ | Còn |
| 6 | SOIL-006 | Em sẽ đến cùng cơn mưa | Ichikawa Takuji | Tình cảm, Giả tưởng | Như mới | 85.000đ | 45.000đ | Còn |
| 7 | SOIL-007 | Nhật ký Bridget Jones | Helen Fielding | Tình cảm | Tốt | 105.000đ | 52.000đ | Còn |
| 8 | SOIL-008 | Nhà giả kim | Paulo Coelho | Văn học kinh điển, Giả tưởng | Tốt | 79.000đ | 40.000đ | Còn |
| 9 | SOIL-009 | Mắt biếc | Nguyễn Nhật Ánh | Văn học Việt Nam, Tình cảm | Như mới | 99.000đ | 50.000đ | Còn |
| 10 | SOIL-010 | Và rồi chẳng còn ai | Agatha Christie | Văn học kinh điển | Khá | 95.000đ | 48.000đ | Còn |
| 11 | SOIL-011 | Thám tử lừng danh Conan – Tập 1 | Aoyama Gosho | Thiếu nhi | Cũ | 22.000đ | 12.000đ | Còn |
| 12 | SOIL-012 | Totto-chan bên cửa sổ | Kuroyanagi Tetsuko | Thiếu nhi | Tốt | 89.000đ | 45.000đ | Còn |
| 13 | SOIL-013 | Đắc nhân tâm | Dale Carnegie | Kỹ năng sống | Tốt | 86.000đ | 52.000đ | Đã bán |
| 14 | SOIL-014 | Dám bị ghét | Kishimi Ichiro, Koga Fumitake | Kỹ năng sống | Như mới | 109.000đ | 55.000đ | Còn |
| 15 | SOIL-015 | English Grammar in Use | Raymond Murphy | Kỹ năng sống | Khá | 235.000đ | 120.000đ | Còn |

Cuốn #13 cố ý để trạng thái "ĐÃ BÁN" để thấy được cách hiển thị sách đã bán.

**Dữ liệu cố định của từng cuốn (đã chắc chắn):**

| # | Tên sách | Tên gốc | Quốc gia tác giả | Ngôn ngữ gốc |
| :---- | :---- | :---- | :---- | :---- |
| 1 | Kiêu hãnh và định kiến | Pride and Prejudice | Anh | Tiếng Anh |
| 2 | Trước ngày em đến | Me Before You | Anh | Tiếng Anh |
| 3 | Rừng Na Uy | ノルウェイの森 (Norwegian Wood) | Nhật Bản | Tiếng Nhật |
| 4 | Tình yêu thời thổ tả | El amor en los tiempos del cólera | Colombia | Tiếng Tây Ban Nha |
| 5 | Cuốn theo chiều gió | Gone with the Wind | Mỹ | Tiếng Anh |
| 6 | Em sẽ đến cùng cơn mưa | いま、会いにゆきます | Nhật Bản | Tiếng Nhật |
| 7 | Nhật ký Bridget Jones | Bridget Jones's Diary | Anh | Tiếng Anh |
| 8 | Nhà giả kim | O Alquimista | Brazil | Tiếng Bồ Đào Nha |
| 9 | Mắt biếc | (sách Việt) | Việt Nam | Tiếng Việt |
| 10 | Và rồi chẳng còn ai | And Then There Were None | Anh | Tiếng Anh |
| 11 | Thám tử lừng danh Conan – Tập 1 | 名探偵コナン | Nhật Bản | Tiếng Nhật |
| 12 | Totto-chan bên cửa sổ | 窓ぎわのトットちゃん | Nhật Bản | Tiếng Nhật |
| 13 | Đắc nhân tâm | How to Win Friends and Influence People | Mỹ | Tiếng Anh |
| 14 | Dám bị ghét | 嫌われる勇気 | Nhật Bản | Tiếng Nhật |
| 15 | English Grammar in Use | English Grammar in Use | Anh | Tiếng Anh |

Các cuốn dịch sang tiếng Việt thì ngôn ngữ hiển thị trên trang là "Tiếng Việt"; riêng cuốn 15 ghi "Tiếng Anh".

---

## **9. Phần chưa có đặc tả (chờ nhóm chốt)**

Các phần dưới đây chưa có đặc tả. Thu mua, Liên hệ, Cộng đồng và Hồ sơ người dùng đã có đặc tả trong file Page Specs. Không tự làm trước khi có đặc tả.

| Hạng mục | Chỗ được nhắc | Trạng thái |
| :---- | :---- | :---- |
| Thu mua sách | Header, footer, trang chủ, Về chúng tôi (mục E) | Đã có đặc tả (Page Specs mục 1). Còn TBD: quy tắc định giá điểm (mục 10) |
| Trang 404 và trang lỗi chung | — | Chưa có đặc tả |

---

## **10. Nội dung chờ xác nhận (TBD)**

Danh sách này phải được cập nhật mỗi khi chốt một mục. Khi xong thì xóa dòng và xóa marker tương ứng trong các file.

| # | Nội dung | Vị trí trong file | Người phụ trách |
| :---- | :---- | :---- | :---- |
| 1 | Phí ship chính thức (hiện 25.000đ, giá demo) | Product mục 2, 6; PA mục 2.3C, 2.3F | [TBD] |
| 2 | Thời gian gửi hàng (hiện 1–2 ngày làm việc) | Product mục 6; PA mục 5 | [TBD] |
| 3 | Thời hạn đổi trả (hiện 3 ngày) | Product mục 6; PA mục 6 | [TBD] |
| 4 | Thông tin liên hệ: email, Zalo, hotline | Product mục 4 (footer); PA mục 12 | [TBD] |
| 5 | Link mạng xã hội | Product mục 4 (footer) | [TBD] |
| 6 | Số liệu tác động, ví dụ số cuốn đã được tái sử dụng. Mặc định ẩn, chỉ hiện khi có số đã xác minh | PA mục 6.2B | [TBD] |
| 7 | Ảnh thật: ảnh bìa (`cover`) và ảnh gallery (`photos`) cho 15 cuốn, cùng ảnh banner và ảnh giới thiệu | Mọi chỗ có placeholder | [TBD] |
| 8 | Dữ liệu 15 cuốn thật từ file CSV đã chốt | Product mục 8 | [TBD] |
| 9 | Quy tắc định giá điểm khi thu mua (tình trạng, năm xuất bản, độ phổ biến → số điểm) và danh mục sách nhận | Page Specs mục 1.4, 1.5, 1.7 | [TBD] |
| 10 | Hình thức giao sách thu mua: phí và đơn vị vận chuyển, điểm hẹn và khung giờ | Page Specs mục 1.5 | [TBD] |
| 11 | Thông tin điểm hẹn nhận sách | Page Specs mục 2.3 | [TBD] |
| 12 | Tên trang Cộng đồng (hiện là tên đề xuất) | Product mục 2, 4; Page Specs mục 3.3 | [TBD] |
| 13 | Cộng đồng: bài đăng hiện ngay hay chờ duyệt | Page Specs mục 3.7 | [TBD] |
| 14 | Hồ sơ công khai: có cho phép xem kệ sách hay không (mặc định tắt) | Page Specs mục 4.3 | [TBD] |

&nbsp;
