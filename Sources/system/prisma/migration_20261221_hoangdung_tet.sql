-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_* (tính năng độc lập "Hóa đơn bánh chưng Tết")
-- Ngày: 2026-12-21
-- Áp dụng thủ công qua script Node (KHÔNG dùng prisma migrate dev/deploy —
-- xem CLAUDE.md mục Hạ tầng: lỗi engine với multiSchema trên DB này).
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS webdrop.hoang_dung_admins (
    id         SERIAL PRIMARY KEY,
    username   TEXT NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webdrop.hoang_dung_invoices (
    id             SERIAL PRIMARY KEY,
    title          TEXT NOT NULL,
    unit_price     INTEGER NOT NULL,
    unit           TEXT NOT NULL,
    total_quantity INTEGER NOT NULL,
    created_at     TIMESTAMP NOT NULL DEFAULT now(),
    updated_at     TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webdrop.hoang_dung_orders (
    id         SERIAL PRIMARY KEY,
    invoice_id INTEGER NOT NULL REFERENCES webdrop.hoang_dung_invoices(id) ON DELETE CASCADE,
    full_name  TEXT NOT NULL,
    quantity   INTEGER NOT NULL,
    note       TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hoang_dung_orders_invoice_id_idx ON webdrop.hoang_dung_orders(invoice_id);
