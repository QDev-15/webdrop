-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_* — thêm trạng thái "hoàn thành" cho hóa đơn lớn +
-- bỏ ràng buộc NOT NULL của target_quantity (số lượng/thành tiền nay tính từ
-- tổng các đơn con, không còn nhập lúc tạo mặt hàng).
-- Ngày: 2026-12-21 (bản b, sau migration_20261221_hoangdung_tet.sql).
-- Áp dụng thủ công qua script Node (apply_20261221b.mjs) dùng DIRECT_URL —
-- KHÔNG dùng prisma migrate dev/deploy (xem CLAUDE.md mục Hạ tầng: lỗi engine
-- multiSchema trên DB này). Các lệnh đều idempotent (IF NOT EXISTS / DROP NOT NULL).
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE webdrop.hoang_dung_invoices
    ADD COLUMN IF NOT EXISTS completed BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE webdrop.hoang_dung_invoice_items
    ALTER COLUMN target_quantity DROP NOT NULL;
