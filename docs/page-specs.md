# **SOIL SÁCH – ĐẶC TẢ 4 TRANG BỔ SUNG: THU MUA, LIÊN HỆ, CỘNG ĐỒNG, HỒ SƠ NGƯỜI DÙNG**

**Phạm vi:** Thu mua sách (Buy back), Liên hệ (phần chân trang), Cộng đồng (bài đăng và bình luận), Hồ sơ người dùng.

**Quy ước dùng chung:** Mọi quy tắc màu, font, breakpoint, cách ghi tiền (55.000đ), ngày (DD/MM/YYYY), placeholder ảnh và marker `[TBD: ...]` lấy theo file Product mục 2 và mục 10. Đây là bản chạy bằng React thuần, không dùng Wix. Tìm kiếm sách toàn site xem Product mục 5A (Trang Tìm kiếm). Mọi dữ liệu là demo lưu localStorage và phải có nhãn "Demo" khi cần.

**Tham khảo:** Bá Tân (batansach.com) và PangoBooks (pangobooks.com) được dùng để lấy **cấu trúc và luồng**, không sao chép nội dung, logo, hình ảnh hay chữ của họ. Thông tin liên hệ, chi nhánh và thông tin kinh doanh của Bá Tân không được đưa vào đặc tả này. Soil Sách dùng thông tin riêng, điền bằng `[TBD]` cho đến khi nhóm có số thật.

---

## **1. THU MUA SÁCH (BUY BACK / BÁN LẠI SÁCH CŨ)**

### **1.1. Mục tiêu**
- Người đọc gửi sách cũ cho Soil Sách và nhận đề xuất thu mua hoặc điểm Xanh.
- Admin xem, báo giá và duyệt yêu cầu trong cùng hệ thống.
- Nguồn hàng của Soil Sách không phụ thuộc vào vựa sách, nhưng vẫn được kiểm soát chất lượng như hàng khác.

### **1.2. Tham khảo và lý do chọn**

| Nguồn | Lấy gì | Không lấy |
| :---- | :---- | :---- |
| Bá Tân | Trang "Bán lại sách cũ" có phần giải thích lý do bán, các bước, nhận sách tận nhà với lô lớn, liệt kê loại sách nhận, và giá phụ thuộc thể loại, tác giả, tình trạng, nhu cầu thị trường. Có đổi sách lấy sách khác | Không có form, chỉ liên hệ qua điện thoại/Zalo. Soil Sách làm form để có dữ liệu đầy đủ để xử lý |
| PangoBooks | Luồng 5 bước đăng bán: thông tin sách, tình trạng, giá, đăng. Người bán tự đặt giá | Tải app, chọn USPS, thanh toán PayPal, đơn vị tiền USD |

### **1.3. Cách vào**
- Mục "Bán lại sách cũ" trên menu header (ngang hàng Danh mục, không nằm trong Danh mục).
- Nút "Gửi sách bán lại" ở trang chủ, khối riêng sau khối "Vì sao mua ở Soil Sách".
- Link "Bán lại sách" ở footer và trang Về chúng tôi (mục E, người muốn bán lại sách).
- Thành viên chưa đăng nhập khi bấm gửi: mở modal đăng nhập, sau đó quay lại đúng form với dữ liệu đã nhập.

### **1.4. Bố cục trang (từ trên xuống)**

1. **Tiêu đề:** "Bán lại sách cũ cho Soil Sách"
2. **Mô tả ngắn:** Sách đã đọc xong không cần nằm yên trên kệ. Soil Sách nhận lại, kiểm tra và đưa đến người đọc tiếp theo.
3. **Ba lợi ích** (thẻ icon Olive): nhận điểm Xanh để mua sách mới; quy trình rõ ràng từng bước; sách được kiểm tra tình trạng trước khi nhận giá.
4. **Các bước** (5 bước ngang trên desktop, dọc trên mobile):
   1. Gửi thông tin sách (form bên dưới)
   2. Soil Sách xem xét và báo giá
   3. Bạn chấp nhận hoặc từ chối
   4. Gửi sách theo hình thức đã chọn
   5. Soil Sách kiểm tra và hoàn tất, cộng điểm
5. **Loại sách nhận và không nhận:** Nhận: sách còn đọc được, đủ trang, bìa không rách lớn. Không nhận: sách ẩm mốc, mất trang, sách có ghi chú quá nhiều, sách lậu hoặc in không rõ nguồn. [TBD: xác nhận danh mục nhận và từ chối]
6. **Form gửi sách** (mục 1.5)
7. **Điểm Xanh ước tính:** dòng nhắc "Điểm ước tính sẽ hiện sau khi bạn nhập tình trạng. Điểm chính thức do Soil Sách xác nhận." Quy tắc tính điểm: [TBD: xem file Product mục 10]
8. **Câu hỏi thường gặp** (3–5 câu, mục 1.7)
9. **Nút cuối trang:** "Gửi sách ngay" (cuộn lên form) và "Liên hệ hỗ trợ" → trang Liên hệ

### **1.5. Form gửi sách**

**Thông tin sách**

| Trường | Bắt buộc | Ghi chú |
| :---- | :---- | :---- |
| Tên sách | Có | Tối đa 120 ký tự. Có note hướng dẫn gửi nhiều cuốn ("Tên sách 1, Tên sách 2,...") |
| Tác giả | Có | |
| Nhà xuất bản | Không | |
| Năm xuất bản | Không | Dạng số, 4 chữ số |
| ISBN | Không | Chỉ nhập chữ và số |
| Thể loại | Có | Chọn 1 đến 2 trong 6 danh mục của Soil Sách |
| Số lượng cuốn | Có | Từ 1 đến 50 cho mỗi lần gửi. Lô lớn hơn đi qua liên hệ |

**Tình trạng (người gửi tự khai, admin kiểm tra lại)**
- Mức độ: Như mới / Tốt / Khá / Cũ (cùng thang với storefront, có icon ●●●●)
- Ố vàng: Không / Nhẹ / Nhiều
- Ghi chú, gạch chân: Không / Có
- Rách bìa: Không / Có
- Mất trang: Không / Có
- Ghi chú thêm (không bắt buộc, tối đa 300 ký tự; có gợi ý ghi thêm tên sách hoặc tình trạng riêng từng cuốn khi gửi nhiều quyển)

**Ảnh**
- Tối thiểu 3, tối đa 8 ảnh: bìa trước, bìa sau, gáy, ruột, vết hư. Dùng placeholder theo file Product mục 2 khi chưa có ảnh thật (chỉ áp dụng cho bản demo).
- Mỗi ảnh tối đa 5MB, định dạng JPG hoặc PNG.

**Hình thức giao sách** (chọn một)
- Gửi qua đơn vị vận chuyển, người gửi tự chịu phí. [TBD: xác nhận phí và đơn vị]
- Mang đến điểm hẹn. [TBD: địa chỉ điểm hẹn và khung giờ]
- Soil Sách nhận lô lớn tại nhà: không mở trong bản demo. Ghi chú trong form để liên hệ.

**Nút:** "Gửi yêu cầu" (Burgundy) và "Lưu nháp" (viền Burgundy, lưu localStorage).

**Thông báo sau khi gửi:** "Đã gửi yêu cầu bán lại sách. Soil Sách sẽ báo giá trong [TBD: số ngày] ngày làm việc. Bạn theo dõi tại Tài khoản → Bán lại sách."

**Quy tắc kiểm tra:**
- Tên sách, tác giả, thể loại và số lượng bắt buộc. Thiếu thì hiện lỗi dưới ô.
- Tối đa 50 cuốn mỗi yêu cầu. Quá thì hiện "Lô lớn hơn 50 cuốn, vui lòng liên hệ Soil Sách".
- Yêu cầu chưa đăng nhập không được gửi. Lưu nháp chỉ cho phép khi đã đăng nhập.

### **1.6. Trạng thái yêu cầu (người bán thấy)**

| Trạng thái | Ý nghĩa | Người bán làm gì |
| :---- | :---- | :---- |
| Mới gửi | Yêu cầu đã được ghi nhận | Chờ |
| Đang xem xét | Admin đang kiểm tra | Chờ |
| Đã báo giá | Có đề xuất thu mua và điểm | Chấp nhận hoặc từ chối |
| Đã chấp nhận | Người bán đồng ý đề xuất | Gửi sách hoặc mang đến điểm hẹn |
| Từ chối | Người bán không đồng ý đề xuất | Không cần làm gì |
| Đã nhận sách | Soil Sách đã nhận được sách | Chờ kiểm tra |
| Hoàn tất | Đã kiểm tra, điểm đã được cộng | Xem điểm trong Tài khoản |
| Đã hủy | Yêu cầu bị hủy bởi người bán hoặc admin | Xem lý do |

Trạng thái lấy từ dữ liệu, không phải nội dung tĩnh. Khi Soil Sách cập nhật trạng thái, người bán thấy ngay (cùng cơ chế với đơn hàng).

### **1.7. Câu hỏi thường gặp (nội dung đặc tả)**
- **Soil Sách trả giá dựa trên gì?** Thể loại, tác giả, tên sách, tình trạng thực tế và nhu cầu hiện tại. Không có bảng giá cố định. [TBD: xác nhận nội dung]
- **Tôi có thể từ chối đề xuất không?** Có. Từ chối không mất điểm và không mất phí.
- **Sách không được nhận thì sao?** Soil Sách thông báo lý do và cách xử lý tiếp theo. [TBD: xác nhận có trả lại sách không và ai chịu phí]
- **Điểm Xanh nhận được khi nào?** Khi trạng thái Hoàn tất. Điểm có hạn 12 tháng theo Điều khoản mục 8.
- **Có đổi sách lấy sách không?** Có thể đổi bằng điểm Xanh để mua sách trong shop. Không đổi lấy tiền mặt (theo Điều khoản mục 8).

---

## **2. LIÊN HỆ (PHẦN CHÂN TRANG, CŨNG CÓ TRANG RIÊNG)**

### **2.1. Mục tiêu**
- Khách có đường liên hệ rõ ràng khi cần hỗ trợ đơn hàng, thu mua hoặc đánh giá.
- Không để khách hỏi lòng vòng: mỗi loại vấn đề có một đầu mối.

### **2.2. Cách vào**
- Footer mọi trang: "Liên hệ".
- Trang Đặt hàng thành công: "Liên hệ hỗ trợ".
- Trang Theo dõi đơn hàng: "Liên hệ Soil Sách".
- Trang Bán lại sách: "Liên hệ hỗ trợ".

### **2.3. Bố cục trang Liên hệ**

1. **Tiêu đề:** "Liên hệ Soil Sách"
2. **Mô tả:** "Có thắc mắc về đơn hàng, sách bán lại hay đánh giá? Chọn kênh phù hợp bên dưới."
3. **Các kênh liên hệ** (thẻ, mỗi thẻ có icon Olive):

| Kênh | Nội dung hiển thị | Ghi chú |
| :---- | :---- | :---- |
| Hotline và Zalo | 0900 000 000 · [TBD: khung giờ hỗ trợ] | Nút "Gọi" (`tel:0900000000`) trên mobile |
| Email | hello@soilsach.example | Link `mailto:` + nút "Sao chép" |
| Mạng xã hội | Facebook Soil Sách · Instagram @soilsach.vn · TikTok @soilsach.vn | Hiển thị text/handle gọn |
| Điểm nhận sách | [TBD: địa chỉ điểm hẹn] | Chỉ hiện khi đã có điểm |

4. **Form liên hệ:**
   - Họ và tên (bắt buộc)
   - Email hoặc số điện thoại (bắt buộc một trong hai)
   - Chủ đề (bắt buộc): Đơn hàng / Bán lại sách / Đánh giá / Góp ý khác
   - Mã đơn hàng (không bắt buộc, hiện khi chọn chủ đề Đơn hàng)
   - Nội dung (bắt buộc, tối thiểu 20 ký tự, tối đa 1.000 ký tự)
   - Nút "Gửi" (Burgundy)
   - Bản demo: không gửi đi đâu. Sau khi gửi hiện "Demo: Soil Sách đã ghi nhận yêu cầu của bạn." Không được hiện như đã gửi thật.
5. **Câu hỏi thường gặp** (3–5 câu, lấy từ Điều khoản để nhất quán).
6. **Bản đồ:** khối placeholder, kèm nút "Chỉ đường" khi có địa chỉ thật. [TBD: địa chỉ]
7. **Thông tin pháp lý:** không hiển thị khi chưa có thông tin thật. Không tự thêm mã số thuế hay tên chủ kinh doanh.

### **2.4. Thông báo lỗi**
- "Vui lòng nhập họ và tên."
- "Vui lòng nhập email hoặc số điện thoại để chúng mình phản hồi."
- "Vui lòng chọn chủ đề."
- "Nội dung cần ít nhất 20 ký tự."

---

## **3. CỘNG ĐỒNG (BÀI ĐĂNG VÀ BÌNH LUẬN)**

### **3.1. Mục tiêu**
- Người đọc chia sẻ cảm nhận, kệ sách, câu hỏi về sách và tình trạng sách.
- Tăng lý do quay lại trang, không chỉ mua một lần.
- Không trùng với đánh giá trên trang chi tiết sách. Đánh giá gắn với một cuốn. Bài đăng cộng đồng là chủ đề rộng hơn.

### **3.2. Tham khảo**
- **PangoBooks:** feed, bảng kệ (shelves), hashtag để tìm bài, và liên kết nhanh đến tác giả hoặc bộ sách. Lấy cấu trúc feed và hashtag, không lấy tính năng bán hàng qua app.
- **Bá Tân:** mục Tin tức có sự kiện, bài viết và review sách. Lấy ý tưởng mục review và sự kiện, không sao chép bài viết.
- **Nhóm đọc sách trên Facebook:** tham khảo cách bài đăng có chủ đề rõ, bình luận ngắn, hỏi đáp về sách. Không sao chép bài của thành viên thật.

### **3.3. Tên và cách vào**
- Tên đề xuất: **Cộng đồng** (chưa chốt, [TBD: tên trang]). Đặt trên menu header, sau "Về chúng tôi" hoặc giữa "Danh mục" và "Về chúng tôi".
- Cách vào: menu header, footer, nút "Xem cộng đồng" ở trang chủ khối cuối cùng trước footer.

### **3.4. Bố cục trang Cộng đồng (feed)**

1. **Tiêu đề:** "Cộng đồng Soil Sách"
2. **Mô tả:** "Chia sẻ cảm nhận, khoe kệ sách, hỏi đáp về sách và tình trạng sách với những người đọc khác."
3. **Thanh lọc và tìm kiếm:** ô tìm kiếm trong Cộng đồng tìm trong tiêu đề, nội dung, hashtag và tên sách gắn kèm. Kết quả mới nhất trước. Lọc theo loại bài (Tất cả / Cảm nhận / Hỏi đáp / Kệ sách / Thông báo), lọc theo hashtag. Hashtag hiện dạng chip. [TBD: có tìm trong bình luận không. Đề xuất: không, để demo đơn giản.] Đây không phải Trang Tìm kiếm sách (Product mục 5A).
4. **Nút "Viết bài"** (Burgundy, chỉ hiện khi đã đăng nhập; chưa đăng nhập thì mở modal đăng nhập).
5. **Feed**: danh sách bài đăng, mới nhất trước, tải thêm khi cuộn (desktop) hoặc nút "Xem thêm" (mobile).
6. **Cột phải (desktop):** hashtag phổ biến, sách được nhắc nhiều nhất, thành viên mới. Trên mobile, các khối này nằm dưới cùng feed.

### **3.5. Cấu trúc một bài đăng (card trong feed)**

| Vị trí | Nội dung |
| :---- | :---- |
| Đầu bài | Ảnh đại diện tròn (chữ cái đầu nếu chưa có ảnh), tên hiển thị, thời gian đăng ("2 giờ trước" hoặc DD/MM/YYYY), nhãn "Thành viên" hoặc "Soil Sách" |
| Loại bài | Tag nhỏ: Cảm nhận, Hỏi đáp, Kệ sách, Thông báo |
| Tiêu đề | Chỉ có với bài Hỏi đáp và Thông báo (tối đa 2 dòng) |
| Nội dung | Tối đa 3 dòng trong feed, bấm để mở bài đầy đủ |
| Ảnh | Tối đa 4 ảnh, lưới 2 cột. Dùng placeholder khi chưa có ảnh thật |
| Sách gắn kèm | Nếu có, hiện dòng "Sách: [tên] · [mã SOIL-xxx]" bấm được dẫn đến trang chi tiết sách |
| Hashtag | Tối đa 3 hashtag, bấm để lọc |
| Thanh tương tác | Số lượt hữu ích, số bình luận, nút "Hữu ích" (+5 Điểm Xanh cho tác giả bài viết, ẩn với tác giả), nút "Bình luận", nút "Chia sẻ liên kết" |

**Chi tiết bài đăng** (bấm vào card): nội dung đầy đủ, toàn bộ ảnh (gallery như trang chi tiết sách), danh sách bình luận, ô viết bình luận ở cuối.

### **3.6. Bình luận**
- Tối đa 2 cấp: bình luận gốc và trả lời một cấp. Trả lời của trả lời được gộp vào cùng một nhánh.
- Mỗi bình luận hiện: avatar, tên, thời gian, nội dung, nút "Thích" và "Trả lời".
- Bình luận dài hơn 300 ký tự được rút gọn, có nút "Xem thêm".
- Bình luận của chính tác giả bài viết có nhãn "Tác giả".
- Bình luận từ tài khoản Soil Sách có nhãn "Soil Sách".
- Chưa đăng nhập: thấy bình luận nhưng ô viết bình luận hiện "Đăng nhập để bình luận".
- Ô viết bình luận: tối đa 500 ký tự, có bộ đếm.

### **3.7. Viết bài**
- Modal hoặc trang riêng, trên mobile là trang toàn màn hình.
- Trường:
  - Loại bài (bắt buộc): Cảm nhận, Hỏi đáp, Kệ sách
  - Tiêu đề (bắt buộc với Hỏi đáp, không bắt buộc với loại khác, tối đa 120 ký tự)
  - Nội dung (bắt buộc, 20 đến 2.000 ký tự)
  - Gắn sách (không bắt buộc): tìm theo tên hoặc mã SOIL, cùng quy tắc không phân biệt dấu và gợi ý tối đa 5 sách như Trang Tìm kiếm (Product mục 5A). Chỉ gắn được sách đang có trong catalogue.
  - Ảnh (không bắt buộc, tối đa 4, mỗi ảnh tối đa 5MB)
  - Hashtag (không bắt buộc, tối đa 3, bắt đầu bằng #, không dấu cách)
- Nút "Đăng bài" và "Hủy".
- Sau khi đăng: nếu cần duyệt, hiện "Bài đăng đang chờ Soil Sách duyệt." [TBD: có duyệt bài trước khi hiện hay hiện ngay. Đề xuất: hiện ngay, Soil Sách có quyền ẩn, để giảm việc duyệt trong demo]

### **3.8. Quy tắc nội dung**
- Không đăng số điện thoại, địa chỉ, link ngoài, quảng cáo, nội dung xúc phạm hoặc vi phạm quyền người khác. Đồng bộ với Điều khoản mục 9.
- Bài bị ẩn hiện thông báo cho tác giả: "Bài này đã được Soil Sách ẩn vì không phù hợp với quy định cộng đồng."
- Thành viên bị ẩn bài nhiều lần có thể bị khóa quyền viết bài. Chỉ mô tả, không làm trong demo.

### **3.9. Dữ liệu mẫu (demo, không có người thật)**

Thành viên mẫu: Nguyễn Minh Anh, Hồ Ngọc Diệp, Trần Bảo Ngọc. Đây là tên demo, không phải người thật.

| # | Loại | Người đăng | Nội dung tóm tắt | Sách gắn | Bình luận mẫu |
| :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | Thông báo (ghim lên đầu) | Soil Sách | Soil Sách vừa lên kệ 15 cuốn đầu tiên, các thể loại và cách gửi sách bán lại | Không | 2 bình luận của thành viên, 1 trả lời của Soil Sách |
| 2 | Cảm nhận | Nguyễn Minh Anh | Đọc lại Kiêu hãnh và định kiến, chia sẻ cảm nhận về nhân vật. Có 2 ảnh placeholder | SOIL-001 | 2 bình luận (1 có trả lời) |
| 3 | Hỏi đáp | Trần Bảo Ngọc | Hỏi: Tốt và Khá khác nhau ở đâu khi mua sách cũ? | Không | 1 bình luận của Soil Sách giải thích thang tình trạng theo mục 2 file Product |
| 4 | Kệ sách | Hồ Ngọc Diệp | Khoe góc đọc cuối tuần với 6 cuốn, có ảnh placeholder | Không | 1 bình luận "Kệ đẹp quá" |
| 5 | Cảm nhận | Trần Bảo Ngọc | Chia sẻ cảm nhận sau khi đọc Dám bị ghét, rủ thành viên đọc cùng | SOIL-014 | 3 bình luận, 1 bình luận có "Tác giả" trả lời |

Lưu ý khi nhập nội dung mẫu: nội dung chỉ nói về cảm nhận đọc và cách dùng. Không nói về tình trạng sách, không nói về giá, không dẫn nội dung trích từ sách.

---

## **4. HỒ SƠ NGƯỜI DÙNG**

Trang này gồm hai phần: **hồ sơ công khai** (người khác xem) và **Tài khoản** (chỉ chủ tài khoản xem).

### **4.1. Mục tiêu**
- Người dùng có chỗ tập trung mọi thứ của mình: đơn, điểm Xanh, bài viết, đánh giá, yêu thích.
- Hồ sơ công khai cho cộng đồng thấy ai đang viết gì, không lộ thông tin riêng.

### **4.2. Tham khảo**
- **PangoBooks:** trang cửa hàng công khai có tên hiển thị, giới thiệu ngắn, ngày tham gia, điểm đánh giá. Lấy cấu trúc header hồ sơ, không lấy tính năng bán hàng.
- **Bá Tân:** không có vùng thành viên. Soil Sách khác ở chỗ có tài khoản, điểm Xanh và lịch sử đơn.

### **4.3. Hồ sơ công khai**

**Đường dẫn:** /u/[tên-đăng-nhập]. Khách xem được, không cần đăng nhập.

**Header hồ sơ:**
- Ảnh đại diện tròn (chữ cái đầu nếu chưa có ảnh), tên hiển thị (Fraunces), tên đăng nhập (chữ phụ, ví dụ @minhanh).
- Giới thiệu ngắn: tối đa 150 ký tự.
- Dòng ngày tham gia: "Thành viên từ 03/2026".
- Ba số liệu: số đánh giá đã duyệt, số bài đăng, số cuốn đã mua tại Soil Sách.
- Nhãn "Đã mua tại Soil Sách" nếu có đơn hoàn tất (không hiện số cụ thể của đơn).
- Nút "Theo dõi" không có trong bản demo.

**Tab:**
1. **Bài đăng:** các bài đã đăng, cùng card như trang Cộng đồng.
2. **Đánh giá:** các đánh giá đã duyệt, mỗi đánh giá có tên sách và nút bấm đến trang sách.
3. **Kệ sách:** danh sách sách yêu thích, chỉ hiện nếu chủ tài khoản bật "Cho phép xem kệ sách công khai" (mặc định tắt).

**Không hiện công khai:** email, số điện thoại, địa chỉ, số dư điểm Xanh, lịch sử đơn, số lần từ chối bán lại.

**Khi không có dữ liệu:** "Thành viên này chưa có bài đăng nào." / "Chưa có đánh giá nào." / "Kệ sách đang để riêng tư."

### **4.4. Tài khoản (chỉ chủ tài khoản)**

Vào từ biểu tượng người → "Tài khoản", hoặc menu sau đăng nhập. Bố cục: cột trái là menu, cột phải là nội dung. Trên mobile là danh sách mục, bấm vào mở trang con.

**Menu trái:**

| Mục | Nội dung |
| :---- | :---- |
| Hồ sơ của tôi | Chỉnh sửa thông tin công khai và riêng tư (mục 4.5) |
| Điểm Xanh | Số dư, lịch sử cộng và trừ, hạn dùng (mục 4.6) |
| Đơn hàng của tôi | Danh sách đơn, bấm vào xem chi tiết và theo dõi (file PA mục 4) |
| Bán lại sách | Danh sách yêu cầu thu mua và trạng thái (mục 1.6) |
| Bài đăng của tôi | Danh sách bài, có nút sửa và xóa |
| Sách yêu thích | Danh sách sách đã lưu, có nút "Thêm vào giỏ" nếu còn hàng |
| Địa chỉ giao hàng | Lưu tối đa 3 địa chỉ, chọn mặc định |
| Bảo mật | Đổi mật khẩu (demo), đăng xuất |

### **4.5. Hồ sơ của tôi (chỉnh sửa)**

| Trường | Hiển thị công khai | Bắt buộc | Quy tắc |
| :---- | :---- | :---- | :---- |
| Ảnh đại diện | Có | Không | Tối đa 2MB, JPG hoặc PNG; để trống thì dùng chữ cái đầu |
| Tên hiển thị | Có | Có | 2 đến 40 ký tự |
| Tên đăng nhập | Có | Có | Chữ thường, số, dấu gạch dưới; 3 đến 20 ký tự; không trùng |
| Giới thiệu | Có | Không | Tối đa 150 ký tự |
| Thể loại yêu thích | Có | Không | Chọn tối đa 3 trong 6 danh mục |
| Họ và tên | Không | Có | Dùng cho đơn hàng |
| Email | Không | Có | Dùng cho đăng nhập và xác nhận đơn |
| Số điện thoại | Không | Không | Dùng để tra cứu đơn và liên hệ |
| Cho phép xem kệ sách công khai | Không | Không | Mặc định tắt |

Nút "Lưu thay đổi" (Burgundy), nút "Hủy" (viền Burgundy). Khi chưa lưu mà rời trang: hộp xác nhận "Bạn có thay đổi chưa lưu. Rời trang?"

### **4.6. Điểm Xanh (trong Tài khoản)**

- **Số dư:** con số lớn, quy đổi "tương đương [số] đ" (100 điểm = 1.000đ, tức 1 điểm = 10đ).
- **Lịch sử:** bảng gồm ngày, nội dung, số điểm (+ hoặc −), hạn dùng. Nội dung lấy từ nguồn: đánh giá sách được duyệt (+100 khi > 600 ký tự, +50 khi có ảnh thật, tối đa 150), lượt Hữu ích trên đánh giá (+5/lượt), bài viết Cộng đồng được duyệt (+100 khi > 600 ký tự, +50 khi có ảnh, tối đa 150 và mỗi bài tối đa 1 lần), lượt Hữu ích trên bài viết Cộng đồng (+5/lượt), thu mua hoàn tất (theo đề xuất), dùng khi thanh toán (−), hoàn điểm khi hủy đơn.
- **Điểm sắp hết hạn:** khối nhắc khi có điểm còn dưới 30 ngày. [TBD: xác nhận có nhắc hay không]
- **Cách dùng:** nút "Mua sách" → Tất cả sách. Dòng nhắc: "100 Điểm Xanh = 1.000đ (1 điểm = 10đ). Điểm Xanh dùng tối đa 20% giá trị sách mỗi đơn, không đổi thành tiền mặt."
- Dữ liệu điểm chỉ thay đổi khi Soil Sách duyệt hoặc khi đơn thay đổi trạng thái, không tự sửa được trên giao diện.

### **4.7. Trạng thái và thông báo**
- Chưa có dữ liệu: "Bạn chưa có hoạt động nào. Đọc xong một cuốn sách là bạn có thể chia sẻ cảm nhận ngay."
- Lưu thành công: "Đã lưu thay đổi."
- Tên đăng nhập trùng: "Tên đăng nhập này đã có người dùng. Bạn thử tên khác nhé."
- Ảnh quá dung lượng: "Ảnh vượt quá 2MB, vui lòng chọn ảnh nhỏ hơn."

---

&nbsp;
