-- 0006_post_helpful_points.sql — Chống cộng trùng Điểm Xanh cho lượt Hữu ích bài viết Cộng đồng
DROP INDEX IF EXISTS idx_points_unique_grant;
CREATE UNIQUE INDEX IF NOT EXISTS idx_points_unique_grant
  ON point_transactions(ref_type, ref_id)
  WHERE ref_type IN ('review', 'buyback', 'community_post', 'review_helpful', 'post_helpful') AND delta > 0;
