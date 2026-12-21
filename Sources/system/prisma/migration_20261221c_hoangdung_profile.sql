-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_admins — thêm hồ sơ (avatar + thông tin ngân hàng SePay).
-- Ngày: 2026-12-21 (bản c, sau migration_20261221b_hoangdung_status.sql).
-- Avatar lưu URL (upload qua imgBB như hệ thống chính). 4 field bank theo đúng
-- cấu trúc SePay của hệ thống chính (sepay_bank_name/code/account_no/account_name).
-- KHÔNG lưu sepay_api_key (chỉ dùng tạm lúc sync để lấy 4 field, không persist secret).
-- Áp dụng thủ công qua apply_20261221c.mjs dùng DIRECT_URL (xem CLAUDE.md mục Hạ tầng).
-- Idempotent (ADD COLUMN IF NOT EXISTS).
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS avatar_url         TEXT;
ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_bank_name    TEXT;
ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_bank_code    TEXT;
ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_account_no   TEXT;
ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_account_name TEXT;
