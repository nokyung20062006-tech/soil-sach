-- 0005_diem_xanh_v2.sql — Điểm Xanh v2 (100 điểm = 1.000đ), thưởng bài viết & Bình chọn Hữu ích

CREATE TABLE IF NOT EXISTS review_helpful (
  review_id TEXT NOT NULL REFERENCES book_reviews(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (review_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_review_helpful_user ON review_helpful(user_id);

ALTER TABLE book_reviews ADD COLUMN helpful_count INTEGER NOT NULL DEFAULT 0 CHECK (helpful_count >= 0);
ALTER TABLE community_posts ADD COLUMN points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0);

DROP INDEX IF EXISTS idx_points_unique_grant;
CREATE UNIQUE INDEX IF NOT EXISTS idx_points_unique_grant
  ON point_transactions(ref_type, ref_id)
  WHERE ref_type IN ('review', 'buyback', 'community_post', 'review_helpful') AND delta > 0;

UPDATE users SET points_balance = points_balance * 100 WHERE points_balance > 0;
UPDATE point_transactions SET delta = delta * 100 WHERE delta != 0;
UPDATE orders SET points_used = points_used * 100 WHERE points_used > 0;
UPDATE buyback_requests SET offer_points = offer_points * 100 WHERE offer_points IS NOT NULL AND offer_points > 0;
UPDATE book_reviews SET points_awarded = points_awarded * 100 WHERE points_awarded > 0;
