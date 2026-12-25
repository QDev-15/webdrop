'use client'

import CustomerOrderFlow, { HoangDungBank } from './CustomerOrderFlow'

export interface HoangDungInvoiceItemData {
  id: number
  name: string
  unitPrice: number
  unit: string
}

export interface HoangDungInvoiceData {
  publicSlug: string
  title: string
  completed: boolean
  items: HoangDungInvoiceItemData[]
}

export function formatThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

// Trang order công khai (`/hoangdung/[slug]`) — CHỈ là màn ĐẶT HÀNG của khách.
// Chủ xem/quản lý toàn bộ đơn ở route riêng owner-gated: /hoangdung-tieuhoc-xuandinh/don/[slug].
// `showAllOrders` (dùng bởi route `/hoangdung/[slug]/danh-sach`): hiện thêm đơn của TẤT CẢ
// mọi người (view-only, không có SĐT) — ai cũng chỉ sửa/xóa được đúng đơn của chính mình.
export default function OrderBoard({
  invoice,
  bank = null,
  showAllOrders = false,
}: {
  invoice: HoangDungInvoiceData
  bank?: HoangDungBank | null
  showAllOrders?: boolean
}) {
  return (
    <div className="container py-4" style={{ maxWidth: 960 }}>
      <h1 className="text-center fw-bold text-danger mb-1 h2">{invoice.title}</h1>
      <p className="text-center text-muted mb-3">
        {invoice.items.map((it) => (
          <span key={it.id} className="d-inline-block me-3">
            {it.name}: <strong>{formatThousands(it.unitPrice)} đ</strong>/{it.unit}
          </span>
        ))}
      </p>

      {showAllOrders && (
        <p className="text-center text-muted small mb-3">
          👀 Trang này hiện đơn của <strong>tất cả mọi người</strong> cùng đặt — bạn chỉ sửa/xóa được đúng đơn của mình.
        </p>
      )}

      {invoice.completed && (
        <div className="alert alert-success text-center" role="alert">
          ✅ Đơn hàng đã <strong>hoàn thành / chốt</strong> — không thể đặt hoặc chỉnh sửa thêm.
        </div>
      )}

      <CustomerOrderFlow
        slug={invoice.publicSlug}
        items={invoice.items}
        completed={invoice.completed}
        bank={bank}
        showAllOrders={showAllOrders}
      />
    </div>
  )
}
