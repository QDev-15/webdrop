-- ═══════════════════════════════════════════════════════════════════════════
-- Migration: hoang_dung_* (tính năng độc lập "Hóa đơn bánh chưng Tết")
-- Ngày: 2026-12-21 — bản thiết kế nhiều mặt hàng/hóa đơn (thay bản 1-mặt-hàng ban đầu,
-- bảng invoices/orders ban đầu đang trống dữ liệu nên drop+tạo lại sạch, không migrate dữ liệu).
-- Áp dụng thủ công qua script Node (KHÔNG dùng prisma migrate dev/deploy —
-- xem CLAUDE.md mục Hạ tầng: lỗi engine với multiSchema trên DB này).
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS webdrop.hoang_dung_admins (
    id         SERIAL PRIMARY KEY,
    username   TEXT NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

DROP TABLE IF EXISTS webdrop.hoang_dung_orders CASCADE;
DROP TABLE IF EXISTS webdrop.hoang_dung_invoices CASCADE;

CREATE TABLE webdrop.hoang_dung_invoices (
    id          SERIAL PRIMARY KEY,
    public_slug TEXT NOT NULL UNIQUE,
    title       TEXT NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT now(),
    updated_at  TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE webdrop.hoang_dung_invoice_items (
    id              SERIAL PRIMARY KEY,
    invoice_id      INTEGER NOT NULL REFERENCES webdrop.hoang_dung_invoices(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    unit_price      INTEGER NOT NULL,
    unit            TEXT NOT NULL,
    target_quantity INTEGER NOT NULL,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE webdrop.hoang_dung_orders (
    id         SERIAL PRIMARY KEY,
    invoice_id INTEGER NOT NULL REFERENCES webdrop.hoang_dung_invoices(id) ON DELETE CASCADE,
    full_name  TEXT NOT NULL,
    note       TEXT,
    token_hash TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE webdrop.hoang_dung_order_items (
    id       SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES webdrop.hoang_dung_orders(id) ON DELETE CASCADE,
    item_id  INTEGER NOT NULL REFERENCES webdrop.hoang_dung_invoice_items(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    UNIQUE (order_id, item_id)
);

CREATE INDEX IF NOT EXISTS hoang_dung_invoice_items_invoice_id_idx ON webdrop.hoang_dung_invoice_items(invoice_id);
CREATE INDEX IF NOT EXISTS hoang_dung_orders_invoice_id_idx ON webdrop.hoang_dung_orders(invoice_id);
CREATE INDEX IF NOT EXISTS hoang_dung_order_items_item_id_idx ON webdrop.hoang_dung_order_items(item_id);
