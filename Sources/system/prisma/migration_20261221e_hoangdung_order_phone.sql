-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_orders — thêm SĐT cho đơn con + chặn trùng SĐT/hóa đơn.
-- Ngày: 2026-12-21 (bản e, sau migration_20261221d_hoangdung_paid.sql).
-- Mỗi SĐT chỉ được đặt 1 đơn trong 1 hóa đơn (unique index có điều kiện — đơn cũ
-- phone=NULL không bị ảnh hưởng). SĐT lưu dạng chuẩn hóa (+84 → 0, bỏ khoảng trắng).
-- Áp dụng thủ công qua apply_20261221e.mjs dùng DIRECT_URL (xem CLAUDE.md mục Hạ tầng).
-- Idempotent (IF NOT EXISTS).
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE webdrop.hoang_dung_orders ADD COLUMN IF NOT EXISTS phone TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS hoang_dung_orders_invoice_phone_key
    ON webdrop.hoang_dung_orders (invoice_id, phone)
    WHERE phone IS NOT NULL;
