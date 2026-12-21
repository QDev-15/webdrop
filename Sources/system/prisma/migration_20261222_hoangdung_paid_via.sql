-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_orders — thêm nguồn & số tiền thanh toán.
-- Ngày: 2026-12-22 (sau migration_20261221e_hoangdung_order_phone.sql).
--   paid_via    TEXT    — null/'manual' = chủ tích tay; 'sepay' = webhook SePay khớp.
--   paid_amount INTEGER — số tiền thực nhận (chủ yếu cho giao dịch SePay).
-- Trang chi tiết: giao dịch SePay hiện badge xanh "SePay + số tiền" (ẩn checkbox),
-- còn lại tích tay bằng checkbox.
-- Áp dụng thủ công qua apply_20261222.mjs dùng DIRECT_URL (xem CLAUDE.md mục Hạ tầng).
-- Idempotent (ADD COLUMN IF NOT EXISTS).
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE webdrop.hoang_dung_orders
    ADD COLUMN IF NOT EXISTS paid_via TEXT;

ALTER TABLE webdrop.hoang_dung_orders
    ADD COLUMN IF NOT EXISTS paid_amount INTEGER;
