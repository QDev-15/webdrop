-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_orders — thêm cột "Đã thanh toán" cho từng đơn con.
-- Ngày: 2026-12-21 (bản d, sau migration_20261221c_hoangdung_profile.sql).
-- Chủ (đang đăng nhập) tích đơn nào đã nhận tiền; trang order hiển thị cho mọi người.
-- Áp dụng thủ công qua apply_20261221d.mjs dùng DIRECT_URL (xem CLAUDE.md mục Hạ tầng).
-- Idempotent (ADD COLUMN IF NOT EXISTS).
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE webdrop.hoang_dung_orders
    ADD COLUMN IF NOT EXISTS paid BOOLEAN NOT NULL DEFAULT false;
