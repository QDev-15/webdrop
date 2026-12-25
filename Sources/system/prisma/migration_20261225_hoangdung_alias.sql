-- Alias URL riêng cho mỗi tenant "Quản lý hóa đơn" — thay literal cố định
-- "hoangdung-tieuhoc-xuandinh" bằng /quan-ly-hoa-don/[alias] động theo từng tài khoản.
-- Tenant tự đặt/đổi alias trong Hồ sơ. Áp dụng qua DIRECT_URL bằng
-- prisma/apply_20261225.mjs — KHÔNG dùng prisma migrate. Xem CLAUDE.md.
--
-- LƯU Ý: backfill alias cho tài khoản hiện có KHÔNG làm bằng SQL thuần (`SET alias =
-- username`) vì username không đảm bảo đã là slug hợp lệ (có thể chứa hoa/thường/dấu
-- tiếng Việt/khoảng trắng — form tạo tài khoản không chặn ký tự). Logic backfill thật
-- (chuẩn hóa qua normalizeAlias tương đương normalizeHoangDungAlias + tự thêm hậu tố
-- -2/-3... nếu trùng) nằm trong prisma/apply_20261225.mjs, không lặp lại ở đây.

ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS alias TEXT;

-- Backfill (xem apply_20261225.mjs) rồi mới ép NOT NULL + UNIQUE.
ALTER TABLE webdrop.hoang_dung_admins ALTER COLUMN alias SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hoang_dung_admins_alias_key') THEN
    ALTER TABLE webdrop.hoang_dung_admins ADD CONSTRAINT hoang_dung_admins_alias_key UNIQUE (alias);
  END IF;
END $$;
