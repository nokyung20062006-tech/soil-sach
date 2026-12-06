-- 0003_contact_status.sql — Thêm trạng thái xử lý cho tin nhắn liên hệ
ALTER TABLE contact_messages ADD COLUMN status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'resolved'));
