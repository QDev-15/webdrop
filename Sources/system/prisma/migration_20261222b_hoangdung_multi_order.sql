-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_orders — CHO PHÉP 1 SĐT đặt NHIỀU đơn trong cùng hóa đơn.
-- Ngày: 2026-12-22 (bản b, sau migration_20261222_hoangdung_paid_via.sql).
-- Bỏ partial unique index (invoice_id, phone) cũ — nay 1 người đặt được nhiều đơn con,
-- chủ có nút "Hủy đơn" để xóa đơn đặt nhầm. Thay bằng index thường để tra cứu theo SĐT.
-- Áp dụng thủ công qua apply_20261222b.mjs dùng DIRECT_URL (xem CLAUDE.md mục Hạ tầng).
-- Idempotent.
-- ═══════════════════════════════════════════════════════════════════════════

DROP INDEX IF EXISTS webdrop.hoang_dung_orders_invoice_phone_key;

CREATE INDEX IF NOT EXISTS hoang_dung_orders_invoice_phone_idx
    ON webdrop.hoang_dung_orders (invoice_id, phone);
