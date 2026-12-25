-- Multi-tenant cho "Hóa đơn bánh chưng Tết": mỗi HoangDungAdmin là 1 tenant độc lập,
-- mỗi HoangDungInvoice thuộc về đúng 1 tenant qua owner_id. Xem CLAUDE.md.
-- Áp dụng qua DIRECT_URL bằng prisma/apply_20261224.mjs — KHÔNG dùng prisma migrate.

-- 1. Khóa đăng nhập (không xóa dữ liệu) + API Key SePay riêng (tùy chọn).
ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_api_key TEXT;

-- 2. owner_id cho hoa_dung_invoices — thêm cột (nullable trước), backfill, rồi mới ép NOT NULL + FK.
ALTER TABLE webdrop.hoang_dung_invoices ADD COLUMN IF NOT EXISTS owner_id INTEGER;

-- Backfill: toàn bộ hóa đơn hiện có thuộc về tài khoản gốc "hoangdung" (id=1, tài khoản
-- duy nhất tồn tại trước khi có multi-tenant).
UPDATE webdrop.hoang_dung_invoices SET owner_id = 1 WHERE owner_id IS NULL;

ALTER TABLE webdrop.hoang_dung_invoices ALTER COLUMN owner_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hoang_dung_invoices_owner_id_fkey') THEN
    ALTER TABLE webdrop.hoang_dung_invoices
      ADD CONSTRAINT hoang_dung_invoices_owner_id_fkey
      FOREIGN KEY (owner_id) REFERENCES webdrop.hoang_dung_admins(id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS hoang_dung_invoices_owner_id_idx ON webdrop.hoang_dung_invoices(owner_id);
