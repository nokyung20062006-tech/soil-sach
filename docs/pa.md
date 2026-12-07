# **SOIL SÁCH – NỘI DUNG VÀ ĐẶC TẢ 6 TRANG**

**Phạm vi phụ trách:** Giỏ hàng, Thanh toán, Đặt hàng thành công, Theo dõi đơn hàng, Điều khoản và Điều kiện, Về chúng tôi.

**Quy ước TBD:** Nội dung còn chờ xác nhận được viết dạng `[TBD: ...]`. Danh sách tổng hợp nằm ở mục 10 của file Product.

**Lưu ý:** Tên sách, giá bán, mã đơn hàng, thông tin khách hàng và một số chính sách trong tài liệu là dữ liệu minh họa để phục vụ demo. Nhóm cần xác nhận/thay thế trước khi xem là thông tin chính thức. Bản này làm bằng React thuần, không dùng Wix. Mọi chức năng thanh toán và đăng nhập chỉ mô phỏng, phải có nhãn "Demo".

**Đồng bộ với file Product:** Màu, font, điểm ngắt giao diện, cách ghi tiền (55.000đ), tên trang (Tất cả sách, Về chúng tôi), 4 mức tình trạng, mã sách SOIL-001 đến SOIL-015, danh sách thanh toán và phí giao hàng đều lấy theo mục 2 của file Product. Dữ liệu 15 cuốn lấy theo mục 8 của file Product. Ảnh chưa có thì dùng placeholder theo mục 2 của file Product. Mỗi cuốn sách cũ chỉ có 1 bản nên không có nút tăng/giảm số lượng.

---

# **1\. GIỎ HÀNG**

**Dự án:** Soil Sách – môn Thương mại điện tử, Trường Đại học Ngoại thương, Phân hiệu TP. Hồ Chí Minh.

**Slogan:** Sách cũ, chuyện mới. **Ngôn ngữ website:** Tiếng Việt

## **1.1. Mục tiêu**

- Cho người dùng xem lại những cuốn sách đã chọn.
- Cho phép xóa sách khỏi giỏ (mỗi cuốn chỉ có 1 bản nên không chỉnh số lượng).
- Hiển thị tình trạng sách, giá từng cuốn và tổng tiền.
- Dẫn người dùng sang Thanh toán.

## **1.2. Cách truy cập**

- Nhấn biểu tượng giỏ hàng trên đầu trang.
- Hoặc nhấn **"Thêm vào giỏ"** tại Trang chi tiết sách (nút **"Mua ngay"** thêm sách vào giỏ rồi mở thẳng trang Thanh toán).
- Sau khi thêm thành công, hiện thông báo: **"Đã thêm sách vào giỏ hàng của bạn!"**
- Cho phép chọn "Tiếp tục mua sắm" hoặc "Xem giỏ hàng". Nếu cuốn đó đã có trong giỏ: "Cuốn này đã có trong giỏ của bạn rồi nhé."

## **1.3. Bố cục và nội dung**

### **A. Tiêu đề**

- Tiêu đề: **Giỏ hàng của bạn**
- Mô tả: "Kiểm tra lại những cuốn sách bạn đã chọn trước khi hoàn tất đơn hàng."
- Số lượng: "Bạn đang có 2 cuốn sách trong giỏ hàng." (Số này thay đổi theo giỏ thật.)

### **B. Danh sách sản phẩm**

Mỗi sản phẩm hiển thị:

- Ảnh bìa (hoặc placeholder theo file Product mục 2).
- Tên sách, tác giả, mã sách (dạng SOIL-001).
- Tình trạng: Như mới / Tốt / Khá / Cũ (badge kèm icon ●●●● ... như file Product).
- Giá bán và giá bìa gạch ngang.
- Dòng nhỏ "Còn 1 cuốn duy nhất". Không có nút "−" và "+".
- Nút/icon **"Xóa"**.

#### **Dữ liệu demo:**

| Sách | Mã sách | Tình trạng | Giá bìa | Giá bán |
| :---- | :---- | :---- | :---- | :---- |
| Kiêu hãnh và định kiến – Jane Austen | SOIL-001 | Tốt | 110.000đ | 55.000đ |
| Nhà giả kim – Paulo Coelho | SOIL-008 | Tốt | 79.000đ | 40.000đ |

### **C. Ưu đãi**

- Giai đoạn đầu không có ô nhập mã giảm giá. Ưu đãi duy nhất là **Điểm Xanh** (dùng ở bước Thanh toán). Nếu nhóm muốn thêm voucher sau này thì thêm một ô "Nhập mã giảm giá" + nút "Áp dụng" ở đây và một dòng "Giảm giá" ở Tóm tắt đơn hàng.

### **D. Tóm tắt đơn hàng**

Hiển thị:

- Tạm tính.
- Phí vận chuyển: "Tính ở bước thanh toán" (đồng giá 25.000đ, giá demo).
- Tổng tiền hàng.
- Nút chính: **"Tiến hành thanh toán"**.
- Nút phụ: **"Tiếp tục mua sắm"**.

Ví dụ:

- Tạm tính: 95.000đ
- Phí vận chuyển: Tính ở bước thanh toán
- Tổng tiền hàng: **95.000đ**

### **E. Trạng thái giỏ hàng trống**

- Hình minh họa giỏ hàng/sách (dùng khối placeholder có icon outline, không cần ảnh).
- Tiêu đề: **"Giỏ hàng của bạn đang trống"**
- Mô tả: "Có vẻ bạn chưa chọn cuốn sách nào. Cùng khám phá những câu chuyện mới tại Soil Sách nhé!"
- Nút: **"Khám phá sách"** → Tất cả sách.

## **1.4. Chức năng và quy tắc**

1. **Thêm sản phẩm:** Nhận sách được thêm từ Trang Chi tiết sản phẩm.
2. **Số lượng cố định:** Mỗi cuốn chỉ có 1 bản ("Còn 1 cuốn duy nhất"), nên không có nút "−"/"+". Một cuốn chỉ thêm vào giỏ được một lần.
3. **Xóa sản phẩm:** Hộp thoại xác nhận: "Bạn có chắc muốn xóa cuốn sách này khỏi giỏ hàng không?" với lựa chọn "Giữ lại" và "Xóa".
4. **Kiểm tra tồn kho:** Nếu trong lúc khách chọn mà cuốn sách đã được người khác mua, hiện "Rất tiếc, cuốn này vừa có người nhận mất rồi" và gợi ý xóa khỏi giỏ. (Bản demo chạy trên localStorage nên chỉ kiểm tra được trên cùng một trình duyệt.)
5. **Sách đã bán:** Hiện nhãn "ĐÃ BÁN" và không cho thanh toán với cuốn đó; gợi ý xóa khỏi giỏ.
6. **Cập nhật tổng tiền:** Tự động tính lại khi xóa sách.
7. **Điểm Xanh:** Nếu đã đăng nhập, hiển thị số dư và nhắc rằng điểm được dùng ở Thanh toán. Nếu chưa đăng nhập, hiện dòng nhỏ "Đăng nhập để dùng Điểm Xanh"; khách vẫn thanh toán được không cần đăng nhập.

## **1.5. Điều hướng**

- **Tiến hành thanh toán** → Trang Thanh toán.
- **Tiếp tục mua sắm** → Tất cả sách.
- Nhấn tên/ảnh sách → Trang chi tiết sách tương ứng.

---

# **2\. THANH TOÁN**

## **2.1. Mục tiêu**

- Thu thập thông tin nhận hàng.
- Cho người dùng kiểm tra đơn hàng.
- Chọn giao hàng và thanh toán.
- Cho phép sử dụng Điểm Xanh.
- Xác nhận đơn và chuyển sang Trang Đặt hàng thành công.

## **2.2. Cách truy cập**

- Nhấn **"Tiến hành thanh toán"** tại Trang Giỏ hàng.
- Khách chưa đăng nhập vẫn thanh toán được với tư cách khách. Điểm Xanh chỉ dùng được khi đã đăng nhập; ở bước này hiện dòng nhắc "Đăng nhập để dùng Điểm Xanh" (mở modal đăng nhập, xong quay lại đúng bước thanh toán, giữ nguyên thông tin đã nhập).
- Nếu giỏ trống hoặc toàn bộ sách đã bán, không cho tiếp tục.

## **2.3. Bố cục và nội dung**

### **A. Tiêu đề và tiến trình**

- Tiêu đề: **Thanh toán**
- Thanh tiến trình: 1. Giỏ hàng → 2. Thông tin giao hàng → 3. Thanh toán → 4. Hoàn tất.
- Bước hiện tại được làm nổi bật.

### **B. Thông tin người nhận**

Tiêu đề: **Thông tin giao hàng**

Các trường:

- Họ và tên người nhận (bắt buộc).
- Số điện thoại (bắt buộc).
- Email (không bắt buộc; nếu điền thì gửi xác nhận đơn qua email. Bản demo chỉ hiện thông báo "đã gửi", không gửi thật).
- Tỉnh/Thành phố.
- Quận/Huyện.
- Phường/Xã.
- Địa chỉ cụ thể (số nhà, tên đường, tòa nhà...).
- Ghi chú cho người giao hàng (không bắt buộc).

Placeholder:

- Họ và tên: "Nhập họ và tên người nhận"
- Số điện thoại: "Nhập số điện thoại"
- Email: "example@email.com"
- Địa chỉ: "Số nhà, tên đường, phường/xã..."
- Ghi chú: "Ví dụ: Gọi trước khi giao hàng"

#### Thông báo lỗi:

- "Vui lòng nhập họ và tên."
- "Số điện thoại chưa đúng định dạng."
- "Vui lòng chọn tỉnh/thành phố và nhập địa chỉ cụ thể."

### **C. Phương thức giao hàng**

Chỉ có một phương thức: **Giao hàng tiêu chuẩn**, phí đồng giá **25.000đ**, sách được gửi đi trong [TBD: xác nhận 1–2 ngày làm việc] (thời gian giao thực tế tùy khu vực). Hiển thị tên phương thức, thời gian gửi và phí giao hàng. Con số 25.000đ là giá demo dùng chung cho cả bộ tài liệu [TBD: chốt phí ship]; nếu đổi thì đổi ở mọi file và hằng số trong code cùng lúc.

### **D. Phương thức thanh toán**

Ba lựa chọn, giống danh sách ở Product mục 2:

- Thanh toán khi nhận hàng (COD).
- Chuyển khoản ngân hàng (quét mã VietQR).
- Ví MoMo.

Không có thanh toán bằng thẻ tín dụng. Mỗi lựa chọn dùng radio button. Cả ba đều là **Demo**: không kết nối cổng thanh toán thật, không yêu cầu nhập thông tin thẻ ngân hàng hoặc mật khẩu ví. Khi chọn chuyển khoản hoặc MoMo, hiện khối mã QR/hướng dẫn mô phỏng có nhãn "Demo".

### **E. Sử dụng Điểm Xanh**

- Tiêu đề: **Sử dụng Điểm Xanh** (chỉ hiện khi đã đăng nhập; khách chưa đăng nhập thấy dòng nhắc đăng nhập)
- Ví dụ hiển thị: "Bạn đang có 3.000 Điểm Xanh."
- Quy đổi: "100 Điểm Xanh = 1.000đ (1 điểm = 10đ)."
- Ô nhập số điểm, thanh trượt chọn nhanh, nút "Sử dụng tối đa" và nút "Đặt lại".
- Hiển thị số tiền được giảm và số điểm còn lại.

Ví dụ:

- Số dư: 3.000 điểm.
- Điểm sử dụng: 1.000 điểm.
- Giá trị giảm: 10.000đ.
- Điểm còn lại: 2.000 điểm.

Quy tắc:

- Không dùng nhiều hơn số dư.
- Tối đa 20% giá trị tiền sách (không tính phí vận chuyển), đúng như Điều khoản mục 8. Với đơn demo 95.000đ, tối đa 1.900 điểm (19.000đ).
- Cập nhật tổng tiền ngay khi thay đổi số điểm.
- Chỉ trừ điểm sau khi đơn được đặt thành công theo quy trình demo.

### **F. Tóm tắt đơn hàng**

Hiển thị ảnh bìa (hoặc placeholder), tên sách, mã sách, tình trạng và giá bán từng cuốn.

Ví dụ tính tiền demo:

| Khoản mục | Số tiền |
| :---- | :---- |
| Kiêu hãnh và định kiến | 55.000đ |
| Nhà giả kim | 40.000đ |
| Tạm tính | 95.000đ |
| Phí vận chuyển | 25.000đ (giá demo) |
| Điểm Xanh sử dụng | -10.000đ |
| **Tổng thanh toán** | **110.000đ** |

Phí vận chuyển 25.000đ là giá demo dùng chung cho cả bộ tài liệu. Nhóm thay bằng mức phí chính thức nếu có.

### **G. Xác nhận đơn hàng**

- Checkbox: "Tôi đã đọc và đồng ý với Điều khoản và Điều kiện của Soil Sách."
- "Điều khoản và Điều kiện" là liên kết đến Điều khoản và Điều kiện.
- Nút chính: **"Đặt hàng"**.
- Nút phụ: **"Quay lại giỏ hàng"**.
- Nếu chưa tick: "Vui lòng xác nhận đồng ý với Điều khoản và Điều kiện trước khi đặt hàng."

## **2.4. Quy tắc khi nhấn "Đặt hàng"**

1. Kiểm tra các trường bắt buộc.
2. Kiểm tra địa chỉ, số điện thoại và phương thức thanh toán.
3. Kiểm tra lần cuối mỗi cuốn còn bán (nếu đã bán thì báo lỗi, không tạo đơn).
4. Kiểm tra số Điểm Xanh sử dụng.
5. Tính tổng tiền cuối cùng.
6. Tạo mã đơn hàng duy nhất (định dạng SS-YYYYMMDD-NNN).
7. Lưu thông tin đơn và chi tiết sản phẩm.
8. Đánh dấu các cuốn trong đơn là "ĐÃ BÁN" và đặt trạng thái đơn ban đầu là "Đã đặt hàng".
9. Trừ Điểm Xanh đã sử dụng theo quy tắc đã thống nhất.
10. Chuyển sang Trang Đặt hàng thành công.

Nếu có lỗi, giữ lại thông tin đã nhập và hiển thị lỗi cụ thể.

---

# **3\. ĐẶT HÀNG THÀNH CÔNG**

## **3.1. Mục tiêu**

- Xác nhận đặt hàng thành công.
- Cung cấp mã đơn và tóm tắt mua hàng.
- Hướng dẫn người dùng theo dõi đơn.

## **3.2. Cách truy cập**

- Tự động chuyển đến sau khi đặt hàng thành công ở Thanh toán.
- Trang phải nhận đúng dữ liệu đơn vừa tạo; không dùng một mã đơn cố định cho mọi người.

## **3.3. Bố cục và nội dung**

### **A. Thông báo thành công**

- Icon dấu tick/check.
- Tiêu đề: **"Đặt hàng thành công!"**
- Nội dung: "Cảm ơn bạn đã chọn Soil Sách. Những cuốn sách bạn yêu thích đang chuẩn bị cho hành trình đến với bạn."
- Dòng nhắc: "Thông tin đơn hàng đã được ghi nhận."

### **B. Mã đơn hàng**

- Nhãn: **Mã đơn hàng**
- Ví dụ: SS-20261205-001 (mã do hệ thống sinh)
- Nút: **"Sao chép mã đơn"**
- Hướng dẫn: "Hãy lưu lại mã đơn để tiện tra cứu trạng thái giao hàng."

Mã trên chỉ là dữ liệu minh họa. Hệ thống cần tự sinh mã riêng cho mỗi đơn.

### **C. Tóm tắt đơn hàng**

Hiển thị:

- Tên người nhận.
- Số điện thoại.
- Địa chỉ giao hàng.
- Danh sách sách đã mua (tên, mã sách, tình trạng).
- Giá từng cuốn.
- Phí vận chuyển.
- Điểm Xanh đã sử dụng.
- Tổng thanh toán.
- Phương thức thanh toán.
- Trạng thái đơn hàng ban đầu: "Đã đặt hàng".

### **D. Hướng dẫn tiếp theo**

"Đơn hàng của bạn đang được Soil Sách tiếp nhận. Bạn có thể theo dõi tiến trình xử lý và giao hàng tại mục Theo dõi đơn hàng."

### **E. Nút kêu gọi hành động**

- **"Theo dõi đơn hàng"** → Trang Theo dõi đơn hàng.
- **"Tiếp tục khám phá sách"** → Tất cả sách.
- **"Liên hệ hỗ trợ"** → Trang Liên hệ (Page Specs mục 2).

## **3.4. Trạng thái đặc biệt**

- Nếu không tạo được đơn: Không hiển thị trang thành công; hiện lỗi và hướng dẫn quay lại Thanh toán.
- Nếu người dùng tải lại trang: Không tạo thêm đơn hàng mới.
- Nếu người dùng chưa đăng nhập (khách): trang vẫn hiện đủ mã đơn và nút "Sao chép mã đơn"; khách dùng mã đơn + số điện thoại để tra cứu ở Theo dõi đơn hàng. Có dòng gợi ý "Tạo tài khoản để lưu đơn và tích Điểm Xanh".

---

# **4\. THEO DÕI ĐƠN HÀNG**

## **4.1. Mục tiêu**

- Cho người dùng tra cứu tình trạng đơn.
- Hiển thị tiến trình từ lúc đặt đến khi giao thành công.
- Hạn chế việc khách phải liên hệ hỏi trạng thái đơn.

## **4.2. Cách truy cập**

- Nhấn **"Theo dõi đơn hàng"** ở Trang Đặt hàng thành công.
- Chọn "Theo dõi đơn hàng" ở chân trang hoặc tài khoản.
- Tra cứu bằng mã đơn + số điện thoại đặt hàng (bắt buộc cả hai để xác thực). Khách đã đăng nhập xem thêm được trong "Đơn hàng của tôi" (xem Page Specs mục 4.4).

## **4.3. Bố cục và nội dung**

### **A. Tiêu đề**

- Tiêu đề: **Theo dõi đơn hàng**
- Mô tả: "Nhập mã đơn hàng để cập nhật hành trình của những cuốn sách bạn đã chọn."

### **B. Form tra cứu**

- Ô nhập mã đơn: "Ví dụ: SS-20261205-001"
- Ô số điện thoại đặt hàng (bắt buộc, dùng để xác thực).
- Nút: **"Tra cứu đơn hàng"**

Thông báo lỗi:

- "Vui lòng nhập mã đơn hàng."
- "Không tìm thấy đơn hàng. Vui lòng kiểm tra lại thông tin."
- "Số điện thoại chưa khớp với đơn hàng."

### **C. Thông tin đơn hàng**

Sau khi tra cứu thành công, hiển thị:

- Mã đơn hàng.
- Ngày đặt hàng.
- Tên người nhận.
- Địa chỉ nhận hàng (có thể che bớt một phần).
- Phương thức thanh toán.
- Tổng thanh toán.
- Danh sách sách: ảnh bìa (hoặc placeholder), tên, mã sách, tình trạng, giá.

### **D. Thanh tiến trình đơn hàng**

5 bước khách nhìn thấy:

1. **Đã đặt hàng:** Hệ thống đã ghi nhận đơn.
2. **Đã xác nhận:** Soil Sách đã xác nhận đơn.
3. **Đang chuẩn bị:** Sách đang được kiểm tra và đóng gói.
4. **Đang giao:** Đơn đã được bàn giao cho đơn vị vận chuyển.
5. **Giao thành công:** Người nhận đã nhận được đơn.

Hiển thị bằng timeline ngang trên desktop hoặc dọc trên mobile. Trạng thái hiện tại được làm nổi bật; trạng thái đã hoàn thành có dấu tick.

### **E. Thông tin vận chuyển**

- Đơn vị vận chuyển (nếu có).
- Mã vận đơn (nếu có).
- Ngày cập nhật gần nhất.
- Ghi chú giao hàng (nếu có).

Bản demo không kết nối đơn vị vận chuyển thật: dùng trạng thái mô phỏng và ghi rõ đây là tiến trình demo; không tạo mã vận đơn giả như dữ liệu thật.

### **F. Trạng thái ngoại lệ**

- **Đơn đã hủy:** Hiển thị "Đơn đã hủy" và lý do nếu có.
- **Giao hàng không thành công:** Hiển thị thông báo và hướng dẫn liên hệ hỗ trợ.
- **Đang chờ thanh toán:** Dùng cho chuyển khoản và MoMo khi chưa được xác nhận thanh toán.
- **Không tìm thấy đơn:** Giữ form tra cứu và hướng dẫn kiểm tra mã.

### **G. Nút kêu gọi hành động**

- **"Tiếp tục mua sắm"** → Tất cả sách.
- **"Liên hệ Soil Sách"** → Liên hệ/chân trang.

## **4.4. Quy tắc dữ liệu**

- Mỗi mã đơn chỉ liên kết với một đơn hàng.
- Người dùng chỉ xem được đơn của mình (khách: bằng mã đơn + số điện thoại; thành viên: qua tài khoản demo).
- Trạng thái phải lấy từ dữ liệu đơn hàng, không phải nội dung tĩnh.
- Khi Soil Sách cập nhật trạng thái, trang theo dõi hiển thị trạng thái mới.

---

# **5\. ĐIỀU KHOẢN VÀ ĐIỀU KIỆN**

## **5.1. Mục tiêu**

- Giúp người dùng hiểu quy định khi mua sách tại Soil Sách.
- Làm rõ đặc thù sản phẩm là sách đã qua sử dụng.
- Công khai nguyên tắc đặt hàng, thanh toán, giao nhận, đổi trả và sử dụng tài khoản/Điểm Xanh.

## **5.2. Bố cục**

- Tiêu đề: **Điều khoản và Điều kiện**
- Có mục lục để nhấn và chuyển nhanh đến từng phần.
- Chia nội dung thành các heading rõ ràng, font dễ đọc, khoảng cách dòng thoáng.

## **5.3. Nội dung**

Chào mừng bạn đến với Soil Sách! Chúng mình tin rằng mỗi cuốn sách đều xứng đáng có thêm một hành trình mới, và cảm ơn bạn đã chọn đồng hành cùng Soil Sách trên hành trình ấy. Trước khi mua sắm và sử dụng các dịch vụ tại website, bạn hãy dành một chút thời gian đọc qua những điều khoản dưới đây nhé. Đây là những nguyên tắc giúp chúng mình cùng xây dựng một không gian mua bán sách cũ minh bạch, an toàn và thân thiện.

### 1. Giới thiệu chung

Soil Sách là nền tảng mua bán sách đã qua sử dụng, nơi những cuốn sách từng được yêu thương có cơ hội tìm đến những người đọc tiếp theo. Khi truy cập website, đăng ký tài khoản hoặc thực hiện giao dịch tại Soil Sách, bạn đồng ý tuân thủ các điều khoản được quy định trên trang này. Chúng mình luôn cố gắng mang đến trải nghiệm mua sắm thuận tiện và minh bạch, đồng thời mong nhận được sự hợp tác từ bạn để mỗi giao dịch đều diễn ra suôn sẻ.

### 2. Thông tin và tình trạng sách

Tại Soil Sách, phần lớn sản phẩm là sách đã qua sử dụng. Vì vậy, mỗi cuốn sách có thể mang những dấu vết nhỏ của hành trình trước đó như vết ố nhẹ, góc sách hơi cong, bìa có dấu hiệu trầy xước hoặc một vài ghi chú. Đây cũng là nét đặc trưng của sách cũ, nhưng chúng mình luôn cố gắng mô tả trung thực để bạn có thể lựa chọn phù hợp.

Tình trạng sách được phân thành bốn mức: **Như mới**, dành cho những cuốn gần như không có lỗi đáng kể; **Tốt**, dành cho sách có dấu hiệu sử dụng nhẹ như hơi ố hoặc xước nhẹ; **Khá**, dành cho sách có nhiều dấu hiệu sử dụng nhưng vẫn đọc được; **Cũ**, dành cho sách có lỗi nhìn rõ như ố vàng, gạch chân hoặc trầy bìa. Mỗi cuốn đều có ảnh thật và danh sách lỗi cụ thể trên trang chi tiết.

Thông tin về tên sách, tác giả, giá bán, tình trạng và hình ảnh thật của sách sẽ được hiển thị trên trang chi tiết của từng cuốn. Chúng mình khuyến khích bạn xem kỹ những thông tin này trước khi đặt hàng để tìm được cuốn sách phù hợp với mong muốn của mình.

### 3. Đặt hàng

Bạn có thể lựa chọn những cuốn sách yêu thích, thêm vào giỏ hàng và tiến hành đặt mua trực tiếp trên website. Để đơn hàng được xử lý chính xác, vui lòng cung cấp đầy đủ và đúng thông tin người nhận, số điện thoại cùng địa chỉ giao hàng.

Một đơn hàng chỉ được xem là ghi nhận thành công sau khi bạn hoàn tất thao tác đặt hàng và nhận được thông báo xác nhận từ Soil Sách. Trong một số trường hợp, chúng mình có thể liên hệ để xác nhận lại thông tin trước khi xử lý đơn.

Mỗi đầu sách cũ tại Soil Sách chỉ có đúng một cuốn, nên tình trạng còn hàng có thể thay đổi ngay trong lúc bạn mua sắm. Bạn có thể mua mà không cần tài khoản. Nếu sản phẩm không còn khả dụng hoặc phát sinh sai lệch về tồn kho, Soil Sách sẽ chủ động thông báo và trao đổi với bạn về phương án phù hợp trước khi tiếp tục xử lý đơn hàng.

### 4. Giá bán và thanh toán

Tất cả giá bán trên website đều được niêm yết bằng Việt Nam Đồng, ví dụ 55.000đ. Tổng số tiền bạn cần thanh toán sẽ bao gồm giá sách, phí vận chuyển và các khoản giảm trừ hợp lệ (nếu có). Chi tiết từng khoản sẽ được hiển thị tại bước thanh toán để bạn dễ dàng kiểm tra trước khi xác nhận đơn hàng.

Soil Sách hiện hỗ trợ các phương thức thanh toán được hiển thị tại trang thanh toán, gồm thanh toán khi nhận hàng (COD), chuyển khoản ngân hàng bằng mã VietQR và ví MoMo. Bạn vui lòng lựa chọn phương thức phù hợp và kiểm tra kỹ thông tin trước khi hoàn tất giao dịch.

Để bảo vệ tài khoản và thông tin cá nhân, bạn không nên chia sẻ mật khẩu, mã xác thực OTP hoặc thông tin bảo mật thanh toán cho bất kỳ ai. Soil Sách không yêu cầu bạn cung cấp những thông tin này qua tin nhắn hoặc các kênh không chính thức.

### 5. Giao hàng

Mỗi cuốn sách tại Soil Sách đều được chuẩn bị cẩn thận trước khi gửi đi. Chúng mình sẽ cố gắng đóng gói sản phẩm phù hợp để hạn chế tình trạng cong góc, trầy bìa hoặc hư hỏng trong quá trình vận chuyển.

Sách được gửi đi trong [TBD: xác nhận 1–2 ngày làm việc], với phí giao hàng đồng giá được hiển thị tại bước thanh toán và trong thông tin xác nhận đơn hàng. Thời gian nhận hàng thực tế có thể thay đổi tùy theo địa chỉ nhận hàng, đơn vị vận chuyển và các yếu tố khách quan.

Sau khi đặt hàng thành công, bạn có thể sử dụng mã đơn hàng để theo dõi quá trình xử lý và giao nhận tại mục **Theo dõi đơn hàng** trên website. Nếu cần thay đổi địa chỉ hoặc thông tin nhận hàng, bạn vui lòng liên hệ Soil Sách sớm nhất có thể. Việc điều chỉnh sẽ phụ thuộc vào tình trạng xử lý của đơn hàng tại thời điểm tiếp nhận yêu cầu.

### 6. Đổi trả và hoàn tiền

Chúng mình hiểu rằng đôi khi cuốn sách bạn nhận được có thể chưa đúng như mong đợi. Vì vậy, Soil Sách hỗ trợ đổi trả trong những trường hợp sản phẩm được giao không đúng với đơn hàng, bị thiếu, hư hỏng đáng kể trong quá trình vận chuyển hoặc có tình trạng khác biệt rõ rệt so với mô tả đã công bố trên website.

Nếu gặp một trong những trường hợp trên, bạn vui lòng liên hệ Soil Sách trong vòng **03 ngày kể từ ngày nhận hàng** [TBD: xác nhận thời hạn], cung cấp mã đơn hàng cùng hình ảnh hoặc video thể hiện tình trạng sản phẩm để chúng mình có cơ sở kiểm tra và hỗ trợ.

Do đặc thù là sách đã qua sử dụng, Soil Sách chưa áp dụng đổi trả đối với trường hợp người mua thay đổi ý định, không còn nhu cầu hoặc không hài lòng với những dấu vết sử dụng đã được mô tả và thể hiện rõ trong thông tin sản phẩm trước khi đặt hàng.

Sau khi xác nhận yêu cầu đổi trả hợp lệ, Soil Sách sẽ trao đổi với bạn về phương án đổi sản phẩm hoặc hoàn tiền phù hợp. Đối với trường hợp hoàn tiền, khoản tiền được hoàn sẽ tương ứng với giá trị sản phẩm đủ điều kiện đổi trả và được xử lý trong vòng **05–07 ngày làm việc** [TBD: xác nhận thời hạn hoàn tiền] kể từ khi hai bên xác nhận phương án hoàn tiền. Phí vận chuyển phát sinh do giao sai sản phẩm hoặc lỗi từ phía Soil Sách sẽ do Soil Sách chịu trách nhiệm.

### 7. Tài khoản người dùng

Bạn có thể tạo tài khoản tại Soil Sách để lưu sách yêu thích, quản lý đơn hàng, theo dõi và dùng Điểm Xanh, viết đánh giá sách. Nếu chỉ muốn mua sách, bạn không cần tài khoản. Khi đăng ký, vui lòng cung cấp thông tin chính xác và cập nhật khi có thay đổi để chúng mình có thể hỗ trợ bạn tốt hơn.

Mỗi người dùng có trách nhiệm bảo mật thông tin đăng nhập và các hoạt động phát sinh từ tài khoản của mình. Nếu phát hiện dấu hiệu truy cập bất thường hoặc nghi ngờ tài khoản bị sử dụng trái phép, bạn nên liên hệ Soil Sách để được hỗ trợ kịp thời.

Chúng mình mong muốn Soil Sách luôn là một nơi văn minh và tích cực. Vì vậy, các hành vi lừa đảo, spam, giả mạo thông tin, đăng tải nội dung vi phạm pháp luật hoặc xâm phạm quyền lợi của người khác đều không được chấp nhận. Soil Sách có quyền ẩn nội dung hoặc tạm khóa tài khoản trong trường hợp phát hiện vi phạm nghiêm trọng.

### 8. Điểm Xanh

Điểm Xanh là chương trình tích lũy điểm thưởng của Soil Sách, được xây dựng nhằm khuyến khích người dùng chia sẻ trải nghiệm và góp phần kéo dài vòng đời của những cuốn sách. Bạn có thể tích lũy điểm thông qua các hoạt động hợp lệ như: viết đánh giá sách được duyệt (**+100 điểm** khi bài trên 600 ký tự, **+50 điểm** khi kèm ảnh thật của cuốn sách, tối đa 150 điểm; **+5 điểm** cho mỗi lượt người đọc khác đánh dấu Hữu ích), viết bài chia sẻ trong Cộng đồng được duyệt (**+100 điểm** khi bài trên 600 ký tự, **+50 điểm** khi có ảnh, tối đa 150 điểm và mỗi bài nhận thưởng tối đa 1 lần), hoặc hoàn tất giao dịch bán lại sách cho Soil Sách theo chương trình thu mua. Điểm Xanh chỉ dùng được khi bạn đã đăng nhập.

Theo quy đổi của Soil Sách, **100 Điểm Xanh tương đương 1.000đ** (1 điểm = 10đ). Điểm có thể được sử dụng để giảm giá trị sách trong đơn hàng tiếp theo. Mỗi đơn hàng được sử dụng tối đa số điểm tương đương **20% giá trị tiền sách trước phí vận chuyển**. Điểm Xanh không được quy đổi thành tiền mặt hoặc chuyển nhượng cho tài khoản khác.

Để đảm bảo quyền lợi cho người dùng, Điểm Xanh có thời hạn sử dụng **12 tháng kể từ ngày được cộng vào tài khoản**. Điểm chỉ được ghi nhận sau khi hoạt động tương ứng được hệ thống xác nhận, chẳng hạn sau khi đánh giá hoặc bài viết cộng đồng được quản trị viên duyệt, nhận lượt Hữu ích hợp lệ, hoặc giao dịch thu mua sách hoàn tất.

Trong trường hợp đơn hàng bị hủy hoặc giao dịch không hoàn tất, số điểm đã sử dụng sẽ được hoàn lại vào tài khoản nếu giao dịch đáp ứng điều kiện hoàn điểm. Soil Sách có quyền điều chỉnh hoặc thu hồi điểm được cộng do lỗi hệ thống, gian lận hoặc hành vi lợi dụng chương trình trái với quy định.

### 9. Đánh giá của người đọc

Soil Sách luôn trân trọng những chia sẻ từ người đọc, bởi mỗi cảm nhận đều có thể giúp một người khác tìm thấy cuốn sách phù hợp với mình. Bạn được khuyến khích viết đánh giá về nội dung sách dựa trên trải nghiệm đọc thực tế và chia sẻ cảm nhận chân thành. Phần tình trạng từng cuốn đã được Soil Sách mô tả riêng ở trang chi tiết.

Để các đánh giá luôn hữu ích và tích cực, nội dung đánh giá cần sử dụng ngôn từ lịch sự, tôn trọng người đọc khác và không chứa thông tin sai lệch, quảng cáo không liên quan, nội dung xúc phạm hoặc vi phạm quyền của bên thứ ba. Các bài đánh giá có thể được quản trị viên kiểm duyệt trước khi hiển thị công khai. Những nội dung không phù hợp với quy định này có thể bị từ chối hoặc ẩn khỏi website. Quy định này cũng áp dụng cho bài đăng và bình luận trong Cộng đồng.

### 10. Quyền và trách nhiệm của Soil Sách

Soil Sách cam kết nỗ lực cung cấp thông tin sản phẩm rõ ràng, mô tả trung thực tình trạng sách trong phạm vi thông tin và hình ảnh hiện có, đồng thời tiếp nhận và xử lý đơn hàng theo quy trình đã công bố. Chúng mình cũng có trách nhiệm hỗ trợ người dùng khi phát sinh vấn đề liên quan đến sản phẩm, thanh toán hoặc giao nhận.

Bên cạnh đó, Soil Sách có thể cập nhật thông tin sản phẩm, giá bán, tình trạng tồn kho và các chính sách hoạt động để phù hợp với tình hình thực tế. Những thay đổi quan trọng sẽ được thông báo trên website để người dùng có thể chủ động theo dõi.

### 11. Thay đổi điều khoản

Để phù hợp với quá trình phát triển và cải thiện dịch vụ, Soil Sách có thể điều chỉnh nội dung Điều khoản và Điều kiện theo từng thời điểm. Phiên bản cập nhật sẽ được đăng tải trực tiếp tại trang này và có hiệu lực kể từ thời điểm được công bố, trừ khi có thông báo khác.

Chúng mình khuyến khích bạn thỉnh thoảng ghé lại trang này để cập nhật những thay đổi mới nhất. Việc tiếp tục sử dụng website sau khi điều khoản được cập nhật đồng nghĩa với việc bạn đã được thông báo về những thay đổi đó.

### 12. Liên hệ với Soil Sách

Nếu có bất kỳ thắc mắc nào về sản phẩm, đơn hàng hoặc các điều khoản trên, đừng ngần ngại liên hệ với chúng mình. Soil Sách luôn sẵn sàng lắng nghe và hỗ trợ để hành trình tìm kiếm những cuốn sách tiếp theo của bạn trở nên dễ dàng hơn.

Bạn có thể tìm thấy thông tin liên hệ tại mục **Liên hệ** ở cuối website: Email hello@soilsach.example, Hotline 0900 000 000, Facebook Soil Sách, Instagram @soilsach.vn, TikTok @soilsach.vn.

**Cảm ơn bạn đã ghé thăm Soil Sách. Mong rằng mỗi cuốn sách bạn chọn hôm nay sẽ gieo thêm một mầm xanh cho ngày mai!**

---

# **6\. VỀ CHÚNG TÔI (GIỚI THIỆU SOIL SÁCH)**

## **6.1. Mục tiêu**

- Giới thiệu tên gọi, ý nghĩa và câu chuyện hình thành Soil Sách.
- Truyền tải thông điệp về việc trao cơ hội đọc tiếp cho sách cũ.
- Giúp người dùng hiểu mô hình hoạt động: mua sách cũ, bán lại sách và chia sẻ đánh giá sách.
- Tạo sự tin tưởng và kết nối cảm xúc với người đọc.

## **6.2. Bố cục và nội dung**

Cách vào: bấm "Về chúng tôi" ở header hoặc chân trang.

### **A. Ảnh bìa giới thiệu thương hiệu**

- Tên thương hiệu: **Soil Sách**
- Slogan: **Sách cũ, chuyện mới.**
- Nội dung ngắn:
  - "Mỗi cuốn sách cũ đều có một hành trình phía sau và còn nhiều câu chuyện đang chờ được viết tiếp. Hãy cùng Soil Sách tìm cho sách một người đọc mới nhé."
- Hình ảnh: dùng placeholder khối (kích thước banner ngang) theo mục 2 file Product. Hình ảnh đề xuất khi có ảnh thật: những cuốn sách cũ xếp thành lớp như nền đất, một mầm cây nhỏ vươn lên giữa các trang sách; tông màu xanh lá, nâu đất, kem giấy. Hình ảnh cần gợi sự sống, tái sử dụng và cảm hứng đọc sách.

### **B. Ý nghĩa tên gọi Soil Sách**

- Tiêu đề: **"Nơi những cuốn sách cũ hóa thành đất lành"**
- Nội dung: "Trước khi có một tán cây rợp bóng, luôn cần một lớp đất màu mỡ âm thầm nuôi dưỡng bộ rễ. Với **Soil Sách**, mỗi cuốn sách cũ không bao giờ là điểm kết thúc — mà chính là lớp **đất lành (soil)** giàu dinh dưỡng để ươm mầm cho những hành trình đọc mới. Thay vì để sách cũ nằm yên phủ bụi, chúng mình chọn cách giữ sách ở lại và tiếp tục hành trình của nó. Tại **Soil Sách**, từng cuốn sách đã qua tay người đọc trước được nâng niu, làm sạch và chờ đợi người chủ tiếp theo. **Soil** là đất — cội nguồn của sự sống. **Soil** cũng gợi nhắc đến **Soul** (tâm hồn) — thứ được bồi đắp qua từng trang chữ. Chọn một cuốn sách tại **Soil Sách** là bạn đang góp phần tái sử dụng sách thay vì sản xuất thêm, và tự bồi đắp thêm một khoảng bình yên cho tâm hồn mình."

[TBD: slot số liệu tác động, mặc định ẩn. Chỉ hiện khi có số đã xác minh, ví dụ: "Soil Sách đã giúp {booksRehomed} cuốn sách có đời thứ hai." Không viết claim về cây hay rừng khi chưa có nguồn.]

### **C. Sứ mệnh**

- Tiêu đề: **"Để sách cũ tiếp tục nuôi dưỡng những hành trình mới"**
- Nội dung:
  - "Soil Sách mong muốn tạo ra một không gian mua bán sách đã qua sử dụng thuận tiện và thân thiện, nơi những cuốn sách vẫn còn giá trị có thể tìm thấy người đọc tiếp theo. Qua đó, chúng mình khuyến khích văn hóa đọc, chia sẻ tri thức và thói quen tái sử dụng sách."

### **D. Giá trị cốt lõi**

Trình bày thành 4 thẻ nội dung kèm biểu tượng:

1. **Trao đời sống mới cho sách:** Giúp sách cũ tiếp tục được đọc, được trân trọng và đến với nhiều người hơn.
2. **Đọc sách dễ tiếp cận:** Mang đến thêm lựa chọn sách đã qua sử dụng với nhiều thể loại và mức giá.
3. **Chia sẻ câu chuyện:** Khuyến khích người đọc viết đánh giá và giới thiệu những cuốn sách mình yêu thích.
4. **Tiêu dùng có ý thức:** Khuyến khích tái sử dụng sách, góp phần kéo dài vòng đời của mỗi cuốn sách.

### **E. Soil Sách hoạt động như thế nào?**

#### **Dành cho người mua:**

1. **Khám phá sách:** Tìm kiếm theo tên sách, tác giả hoặc 6 danh mục: Tình cảm, Văn học kinh điển, Giả tưởng, Văn học Việt Nam, Thiếu nhi, Kỹ năng sống.
2. **Tìm hiểu sản phẩm:** Xem ảnh bìa, mô tả, tình trạng và giá bán của từng cuốn.
3. **Đặt mua:** Thêm sách vào giỏ hàng, điền thông tin giao nhận và thanh toán.
4. **Theo dõi đơn hàng:** Kiểm tra trạng thái xử lý và giao hàng.

#### **Dành cho người muốn bán lại sách:**

1. **Gửi thông tin sách:** Điền tên sách, tình trạng và hình ảnh theo biểu mẫu.
2. **Chờ xét duyệt và báo giá:** Soil Sách xem xét thông tin, tình trạng sách và gửi đề xuất thu mua gồm giá và điểm Xanh.
3. **Chấp nhận hoặc từ chối:** Người bán có thể đồng ý hoặc từ chối đề xuất.
4. **Gửi sách:** Gửi qua đơn vị vận chuyển hoặc mang đến điểm hẹn, theo hình thức đã chọn.
5. **Hoàn tất:** Soil Sách kiểm tra sách và cộng điểm Xanh vào tài khoản.

*Chi tiết form thu mua và quy trình xem Page Specs mục 1.*

### **F. Chia sẻ cảm nhận**

- Tiêu đề: **"Mỗi người đọc đều có một câu chuyện để chia sẻ"**
- Nội dung: "Sau mỗi cuốn sách là một góc nhìn riêng. Soil Sách mong muốn trở thành nơi bạn chia sẻ cảm nhận, đọc những đánh giá của người đọc khác và tìm thấy cuốn sách tiếp theo."
- Nút: **"Khám phá sách"** → Tất cả sách (đọc đánh giá ngay trên trang chi tiết từng cuốn).
- Nút: **"Viết đánh giá"** → Tất cả sách để chọn cuốn muốn đánh giá; form đánh giá nằm ở trang chi tiết từng cuốn (mục 6 file Product), cần đăng nhập.

### **G. Biểu ngữ cuối trang**

- Tiêu đề: **"Sách cũ, chuyện mới"**
- Nội dung: "Chọn một cuốn sách cũ, mở ra một câu chuyện mới và góp thêm một mầm xanh cho hành trình đọc."
- Nút: **"Khám phá sách ngay"** → Tất cả sách.

## **6.3. Thông tin dự án**

- Soil Sách là website bán sách đã qua sử dụng được xây dựng trong khuôn khổ **dự án nhóm Soil Sách – môn Thương mại điện tử, Trường Đại học Ngoại thương, Phân hiệu TP. Hồ Chí Minh**.
- Có thể đặt dòng thông tin này ở cuối trang Giới thiệu hoặc trong chân trang website.
- Không tự thêm tên giảng viên, thành viên, số liệu hoạt động, địa chỉ cửa hàng hay thông tin pháp lý nếu nhóm chưa cung cấp.

---

# **7\. LUỒNG KẾT NỐI GIỮA 6 TRANG**

## **7.1. Luồng mua hàng**

1. Người dùng ở Tất cả sách / Trang chi tiết sách.
2. Nhấn **"Thêm vào giỏ"**.
3. Mở **Trang Giỏ hàng** để kiểm tra sách.
4. Nhấn **"Tiến hành thanh toán"**.
5. Điền thông tin và chọn phương thức tại **Trang Thanh toán**.
6. Nhấn **"Đặt hàng"**.
7. Hệ thống tạo đơn và chuyển đến **Trang Đặt hàng thành công**.
8. Nhấn **"Theo dõi đơn hàng"**.
9. Mở **Trang Theo dõi đơn hàng** và xem tiến trình giao hàng.

## **7.2. Điều hướng phụ**

- Chân trang, header → Về chúng tôi: Xem giới thiệu Soil Sách.
- Chân trang → Điều khoản và Điều kiện: Xem điều khoản.
- Trang Đặt hàng thành công → Tất cả sách: Tiếp tục mua sắm.
- Theo dõi đơn hàng → Liên hệ: Liên hệ khi cần hỗ trợ.
- Thanh toán → Điều khoản và Điều kiện: Đọc điều khoản trước khi đặt hàng.
- Header, footer → Bán lại sách cũ: Gửi sách để nhận điểm Xanh (Page Specs mục 1).
- Header, footer → Cộng đồng: Đọc và đăng bài, bình luận (Page Specs mục 3).
- Tài khoản → Hồ sơ của tôi: Chỉnh sửa hồ sơ, xem Điểm Xanh (Page Specs mục 4).

---

# **8\. YÊU CẦU TRIỂN KHAI WEBSITE**

- Dùng nội dung, tên sách, giá, trạng thái và quy tắc trong tài liệu này làm dữ liệu đầu vào.
- Toàn bộ nội dung hiển thị trên website phải bằng tiếng Việt; dịch các tên trang, tiêu đề, nút bấm và tính năng sang tiếng Việt. Chỉ giữ tên thương hiệu, tên riêng và slogan theo đúng nội dung đã chốt.
- Không tự ý đổi tên thương hiệu **Soil Sách** hoặc slogan **Sách cũ, chuyện mới.**
- Không tự tạo thêm chính sách, số liệu, địa chỉ, đối tác hoặc tính năng chưa được mô tả.
- Dữ liệu ghi rõ là demo chỉ dùng để minh họa giao diện và luồng hoạt động.
- Thiết kế responsive theo ba mức: từ 1024px, 640 đến 1023px, dưới 640px.
- Dùng đúng bảng màu và font ở mục 2 file Product (Fraunces + Open Sans); phong cách ấm áp, gần gũi, vintage/editorial; giao diện mua hàng phải rõ ràng, hiện đại và dễ thao tác.
- Phân cấp tiêu đề rõ, nút kêu gọi hành động dễ nhận biết, form có nhãn và thông báo lỗi cụ thể.
- Các trang phải liên kết theo luồng mua hàng ở mục 7.
- Các thao tác quan trọng cần có phản hồi: thêm/xóa sách, áp dụng điểm, đặt hàng, tra cứu đơn.
- Mọi chức năng chưa kết nối backend (thanh toán, đăng nhập mạng xã hội, gửi email, vận chuyển) phải mô phỏng rõ ràng, có nhãn "Demo"; không hiển thị như thể giao dịch thật đã được xử lý.
- Ảnh chưa có thì dùng placeholder theo file Product mục 2. Không dùng ảnh bìa bản quyền làm ảnh demo.
- Các trang Thu mua sách, Liên hệ, Cộng đồng và Hồ sơ người dùng làm theo file Page Specs. Nội dung chờ xác nhận ghi ở file Product mục 10.
