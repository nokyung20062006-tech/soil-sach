-- 0002_seed.sql — Seed dữ liệu mẫu idempotent cho Soil Sách (INSERT OR IGNORE)

-- 1. 15 cuốn sách đầu tiên từ data/books.json (SOIL-013 available = 0)
INSERT OR IGNORE INTO books (
  sku, slug, title, author, categories_json, condition,
  cover_price, price, available,
  original_title, author_country, language, translator,
  publisher, year, pages, size, binding,
  isbn, flaw, checklist_json,
  seller_note, price_reason, listed_at, cover_url, photos_json
) VALUES
  ('SOIL-001', 'kieu-hanh-va-dinh-kien', 'Kiêu hãnh và định kiến', 'Jane Austen', '["Tình cảm","Văn học kinh điển"]', 'Tốt', 110000, 55000, 1, 'Pride and Prejudice', 'Anh', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, 'Ố nhẹ ở mép trang', '{"yellowing":"Nhẹ","markings":"Không","coverTear":"Không","clearPrint":"Có","missingPages":"Không"}', 'Ố nhẹ ở mép trang, bìa còn đẹp.', 'Sách tình trạng tốt, bản phổ thông.', '2026-12-04', '', '[]'),
  ('SOIL-002', 'truoc-ngay-em-den', 'Trước ngày em đến', 'Jojo Moyes', '["Tình cảm"]', 'Như mới', 135000, 68000, 1, 'Me Before You', 'Anh', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-12-03', '', '[]'),
  ('SOIL-003', 'rung-na-uy', 'Rừng Na Uy', 'Haruki Murakami', '["Tình cảm"]', 'Tốt', 89000, 68000, 1, 'ノルウェイの森 (Norwegian Wood)', 'Nhật Bản', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-12-02', '', '[]'),
  ('SOIL-004', 'tinh-yeu-thoi-tho-ta', 'Tình yêu thời thổ tả', 'Gabriel García Márquez', '["Tình cảm","Văn học kinh điển"]', 'Khá', 119000, 60000, 1, 'El amor en los tiempos del cólera', 'Colombia', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-20', '', '[]'),
  ('SOIL-005', 'cuon-theo-chieu-gio', 'Cuốn theo chiều gió', 'Margaret Mitchell', '["Tình cảm","Văn học kinh điển"]', 'Khá', 220000, 110000, 1, 'Gone with the Wind', 'Mỹ', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-19', '', '[]'),
  ('SOIL-006', 'em-se-den-cung-con-mua', 'Em sẽ đến cùng cơn mưa', 'Ichikawa Takuji', '["Tình cảm","Giả tưởng"]', 'Như mới', 85000, 45000, 1, 'いま、会いにゆきます', 'Nhật Bản', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-18', '', '[]'),
  ('SOIL-007', 'nhat-ky-bridget-jones', 'Nhật ký Bridget Jones', 'Helen Fielding', '["Tình cảm"]', 'Tốt', 105000, 52000, 1, 'Bridget Jones''s Diary', 'Anh', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-17', '', '[]'),
  ('SOIL-008', 'nha-gia-kim', 'Nhà giả kim', 'Paulo Coelho', '["Văn học kinh điển","Giả tưởng"]', 'Tốt', 79000, 40000, 1, 'O Alquimista', 'Brazil', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-12-01', '', '[]'),
  ('SOIL-009', 'mat-biec', 'Mắt biếc', 'Nguyễn Nhật Ánh', '["Văn học Việt Nam","Tình cảm"]', 'Như mới', 99000, 50000, 1, NULL, 'Việt Nam', 'Tiếng Việt', NULL, '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-16', '', '[]'),
  ('SOIL-010', 'va-roi-chang-con-ai', 'Và rồi chẳng còn ai', 'Agatha Christie', '["Văn học kinh điển"]', 'Khá', 95000, 48000, 1, 'And Then There Were None', 'Anh', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-15', '', '[]'),
  ('SOIL-011', 'tham-tu-lung-danh-conan-tap-1', 'Thám tử lừng danh Conan – Tập 1', 'Aoyama Gosho', '["Thiếu nhi"]', 'Cũ', 22000, 12000, 1, '名探偵コナン', 'Nhật Bản', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-14', '', '[]'),
  ('SOIL-012', 'totto-chan-ben-cua-so', 'Totto-chan bên cửa sổ', 'Kuroyanagi Tetsuko', '["Thiếu nhi"]', 'Tốt', 89000, 45000, 1, '窓ぎわのトットちゃん', 'Nhật Bản', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-13', '', '[]'),
  ('SOIL-013', 'dac-nhan-tam', 'Đắc nhân tâm', 'Dale Carnegie', '["Kỹ năng sống"]', 'Tốt', 86000, 52000, 0, 'How to Win Friends and Influence People', 'Mỹ', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-12', '', '[]'),
  ('SOIL-014', 'dam-bi-ghet', 'Dám bị ghét', 'Kishimi Ichiro, Koga Fumitake', '["Kỹ năng sống"]', 'Như mới', 109000, 55000, 1, '嫌われる勇気', 'Nhật Bản', 'Tiếng Việt', '[TBD: dịch giả]', '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-11', '', '[]'),
  ('SOIL-015', 'english-grammar-in-use', 'English Grammar in Use', 'Raymond Murphy', '["Kỹ năng sống"]', 'Khá', 235000, 120000, 1, 'English Grammar in Use', 'Anh', 'Tiếng Anh', NULL, '[TBD: NXB]', '[TBD: năm XB]', '[TBD: số trang]', '[TBD: kích thước]', '[TBD: loại bìa]', NULL, '[TBD: lỗi nổi bật]', 'null', '[TBD: ghi chú của người bán]', '[TBD: lý do giá]', '2026-11-10', '', '[]');

-- 2. 4 thành viên mẫu (src/lib/community.js & src/lib/auth.jsx)
INSERT OR IGNORE INTO users (
  id, google_sub, email, role, is_official,
  name, display_name, username, avatar_url, bio,
  fav_categories_json, phone, public_shelf, addresses_json,
  points_balance, joined_at, updated_at
) VALUES
  ('soil-sach', NULL, 'official@demo.soilsach', 'user', 1, 'Soil Sách', 'Soil Sách', 'soilsach', '/logo-mark.png', '', '[]', '', 0, '[]', 0, '2026-03-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z'),
  ('demo-minhanh', NULL, 'minhanh@demo.soilsach', 'user', 0, 'Nguyễn Minh Anh', 'Minh Anh', 'minhanh', '', '', '[]', '', 0, '[]', 30, '2026-03-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z'),
  ('demo-ngocdiep', NULL, 'ngocdiep@demo.soilsach', 'user', 0, 'Hồ Ngọc Diệp', 'Hồ Ngọc Diệp', 'ngocdiep', '', '', '[]', '', 0, '[]', 0, '2026-11-20T00:00:00.000Z', '2026-11-20T00:00:00.000Z'),
  ('demo-baongoc', NULL, 'baongoc@demo.soilsach', 'user', 0, 'Trần Bảo Ngọc', 'Trần Bảo Ngọc', 'baongoc', '', '', '[]', '', 0, '[]', 0, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z');

-- 3. Giao dịch Điểm Xanh ban đầu cho demo-minhanh (+30 điểm, hạn +12 tháng)
INSERT OR IGNORE INTO point_transactions (
  id, user_id, delta, reason, ref_type, ref_id, expires_at, created_at
) VALUES (
  'pt-demo-minhanh-init',
  'demo-minhanh',
  30,
  'Điểm demo ban đầu',
  'system',
  'demo-init',
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+12 months'),
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
);

-- 4. 5 bài viết cộng đồng mẫu (p1 ghim + p2..p5)
INSERT OR IGNORE INTO community_posts (
  id, user_id, type, title, body, book_sku, images_json, tags_json,
  status, pinned, likes_count, comments_count, created_at, updated_at
) VALUES
  (
    'p1', 'soil-sach', 'thong-bao',
    'Soil Sách lên kệ 15 cuốn đầu tiên',
    'Chào cả nhà! Soil Sách vừa lên kệ 15 cuốn sách cũ đầu tiên, trải đều 6 thể loại: Tình cảm, Văn học kinh điển, Giả tưởng, Văn học Việt Nam, Thiếu nhi và Kỹ năng sống. Mỗi cuốn chỉ có một bản, có ảnh và ghi chú tình trạng riêng.

Nếu nhà bạn có sách đã đọc xong, bạn có thể gửi bán lại cho Soil Sách ở mục "Bán lại sách cũ": điền thông tin, chụp ảnh sách, Soil Sách kiểm tra rồi báo giá bằng Điểm Xanh để bạn đổi lấy cuốn tiếp theo.',
    NULL, '[]', '["#thongbao","#banlaisach"]',
    'published', 1, 2, 3, '2026-12-04T02:00:00.000Z', '2026-12-04T02:00:00.000Z'
  ),
  (
    'p2', 'demo-minhanh', 'cam-nhan',
    '',
    'Cuối tuần rồi mình đọc lại Kiêu hãnh và định kiến sau gần mười năm. Hồi đi học mình chỉ để ý chuyện tình của Elizabeth và Darcy, lần này lại thích cách Elizabeth tự nhận ra mình cũng có định kiến và dám thay đổi suy nghĩ. Darcy cũng vậy, cả hai đều phải bớt tin vào ấn tượng đầu tiên của mình. Đọc lúc lớn hơn thấy truyện hóm hỉnh và tinh tế hơn mình nhớ.

Có ai cũng từng đọc lại một cuốn và thấy khác hẳn lần đầu không?',
    'SOIL-001', '["Ảnh minh họa 1","Ảnh minh họa 2"]', '["#camnhan","#vanhockinhdien","#doclai"]',
    'published', 0, 2, 3, '2026-12-05T13:15:00.000Z', '2026-12-05T13:15:00.000Z'
  ),
  (
    'p3', 'demo-baongoc', 'hoi-dap',
    'Sách tình trạng Tốt và Khá khác nhau ở đâu?',
    'Mình mới mua sách cũ lần đầu nên hơi phân vân. Trên trang thấy ghi tình trạng Tốt và Khá, hai mức này khác nhau thế nào? Sách Khá thì còn đọc thoải mái không mọi người?',
    NULL, '[]', '["#hoidap","#tinhtrangsach"]',
    'published', 0, 1, 1, '2026-12-05T03:30:00.000Z', '2026-12-05T03:30:00.000Z'
  ),
  (
    'p4', 'demo-ngocdiep', 'ke-sach',
    '',
    'Góc đọc cuối tuần của mình: một kệ gỗ nhỏ cạnh cửa sổ với 6 cuốn đang đọc dở và chờ đọc. Sáng chủ nhật pha ấm trà, đọc vài chương là thấy cả tuần nhẹ hẳn. Mọi người khoe góc đọc của mình với nhé!',
    NULL, '["Ảnh kệ sách"]', '["#kesach","#gocdoc"]',
    'published', 0, 1, 1, '2026-12-03T09:00:00.000Z', '2026-12-03T09:00:00.000Z'
  ),
  (
    'p5', 'demo-baongoc', 'cam-nhan',
    '',
    'Mình vừa đọc xong Dám bị ghét. Sách viết dạng đối thoại giữa một triết gia và một chàng trai trẻ nên đọc khá nhanh, nhưng có nhiều ý mình phải dừng lại nghĩ, nhất là chuyện tách bạch việc của mình với việc của người khác. Có chỗ mình chưa đồng ý hẳn nên rất muốn nghe thêm ý kiến.

Ai muốn đọc cùng rồi trao đổi trong Cộng đồng thì để lại bình luận nhé!',
    'SOIL-014', '[]', '["#camnhan","#doccung","#kynangsong"]',
    'published', 0, 1, 4, '2026-12-05T01:00:00.000Z', '2026-12-05T01:00:00.000Z'
  );

-- 5. 12 bình luận mẫu (c1..c12)
INSERT OR IGNORE INTO community_comments (
  id, post_id, user_id, parent_id, body, likes_count, created_at
) VALUES
  ('c1', 'p1', 'demo-ngocdiep', NULL, 'Chúc mừng Soil Sách! Mình đang dọn kệ, chắc sẽ gửi vài cuốn bán lại.', 1, '2026-12-04T03:12:00.000Z'),
  ('c2', 'p1', 'demo-baongoc', NULL, 'Mong sắp tới có thêm sách thiếu nhi để mình mua cho em.', 0, '2026-12-04T04:40:00.000Z'),
  ('c3', 'p1', 'soil-sach', 'c2', 'Cảm ơn bạn đã ghé! Sách mới lên kệ có nhãn "Mới lên kệ" trong mục Tất cả sách, bạn ghé xem thường xuyên nhé.', 1, '2026-12-04T06:05:00.000Z'),
  ('c4', 'p2', 'demo-ngocdiep', NULL, 'Mình cũng thích nhất đoạn Elizabeth đọc lại lá thư và nhận ra mình đã hiểu sai. Lần nào đọc lại cũng thấy đoạn đó hay.', 1, '2026-12-05T14:02:00.000Z'),
  ('c5', 'p2', 'demo-minhanh', 'c4', 'Đúng rồi, tới đoạn đó mình đọc chậm hẳn lại!', 0, '2026-12-05T14:20:00.000Z'),
  ('c6', 'p2', 'demo-baongoc', NULL, 'Đọc bài này xong muốn đọc lại ngay.', 0, '2026-12-05T15:45:00.000Z'),
  ('c7', 'p3', 'soil-sach', NULL, 'Chào bạn! Soil Sách chấm tình trạng theo 4 mức: Như mới ●●●● (gần như không có lỗi đáng kể), Tốt ●●●○ (dấu hiệu sử dụng nhẹ, hơi ố hoặc xước nhẹ), Khá ●●○○ (lỗi nhìn rõ: ố vàng, gạch chân, trầy bìa), Cũ ●○○○ (nhiều dấu hiệu sử dụng nhưng vẫn đọc được). Mỗi cuốn còn có bảng kiểm và ghi chú lỗi riêng ở trang chi tiết sách, bạn xem kỹ trước khi đặt nhé.', 1, '2026-12-05T04:15:00.000Z'),
  ('c8', 'p4', 'demo-baongoc', NULL, 'Kệ đẹp quá!', 0, '2026-12-03T11:30:00.000Z'),
  ('c9', 'p5', 'demo-minhanh', NULL, 'Mình tham gia! Mình đọc nửa cuốn rồi bỏ dở, đây là dịp để đọc tiếp.', 0, '2026-12-05T01:40:00.000Z'),
  ('c10', 'p5', 'demo-baongoc', 'c9', 'Tuyệt quá, mỗi tuần mình đọc một phần rồi lên đây chia sẻ nhé.', 1, '2026-12-05T02:05:00.000Z'),
  ('c11', 'p5', 'demo-ngocdiep', NULL, 'Mình cũng thấy ý "việc của ai người nấy lo" nghe đơn giản mà làm khó ghê.', 0, '2026-12-05T02:30:00.000Z'),
  ('c12', 'p5', 'soil-sach', NULL, 'Cảm ơn bạn đã chia sẻ! Đọc xong bạn có thể viết đánh giá ở trang chi tiết sách để người đọc sau tham khảo.', 0, '2026-12-05T03:00:00.000Z');

-- 6. Lượt thích bài viết mẫu (demo-minhanh không thích bài nào)
INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES
  ('p1', 'demo-ngocdiep', '2026-12-04T02:30:00.000Z'),
  ('p1', 'demo-baongoc', '2026-12-04T04:35:00.000Z'),
  ('p2', 'demo-ngocdiep', '2026-12-05T14:00:00.000Z'),
  ('p2', 'demo-baongoc', '2026-12-05T15:40:00.000Z'),
  ('p3', 'demo-ngocdiep', '2026-12-05T04:00:00.000Z'),
  ('p4', 'demo-baongoc', '2026-12-03T11:25:00.000Z'),
  ('p5', 'demo-ngocdiep', '2026-12-05T02:25:00.000Z');

-- 7. Lượt thích bình luận mẫu
INSERT OR IGNORE INTO comment_likes (comment_id, user_id, created_at) VALUES
  ('c1', 'soil-sach', '2026-12-04T03:20:00.000Z'),
  ('c3', 'demo-baongoc', '2026-12-04T06:10:00.000Z'),
  ('c4', 'demo-baongoc', '2026-12-05T15:42:00.000Z'),
  ('c7', 'demo-baongoc', '2026-12-05T04:20:00.000Z'),
  ('c10', 'demo-ngocdiep', '2026-12-05T02:28:00.000Z');

-- 8. 5 mốc đồng bộ Conditional Polling
INSERT OR IGNORE INTO sync_markers (scope, version) VALUES
  ('books', 1),
  ('orders', 1),
  ('buybacks', 1),
  ('community', 1),
  ('reviews', 1);

-- 9. Bộ đếm tuần tự ban đầu
INSERT OR IGNORE INTO counters (name, seq) VALUES
  ('order', 0),
  ('buyback', 0);
