-- Soft-cancel cho đơn con bánh chưng: chủ "Hủy đơn" sẽ set cancelled=true thay vì xóa hẳn.
-- Đơn đã hủy vẫn hiển thị (nhãn "Đã hủy"), KHÔNG tính vào tổng tiền, KHÔNG chặn đặt đơn mới.
-- An toàn trên DB production: chỉ ADD COLUMN, mặc định false nên các đơn cũ không đổi hành vi.
ALTER TABLE webdrop.hoang_dung_orders ADD COLUMN IF NOT EXISTS cancelled BOOLEAN NOT NULL DEFAULT false;
