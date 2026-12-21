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
export default function OrderBoard({
  invoice,
  bank = null,
}: {
  invoice: HoangDungInvoiceData
  bank?: HoangDungBank | null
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

      {invoice.completed && (
        <div className="alert alert-success text-center" role="alert">
          ✅ Đơn hàng đã <strong>hoàn thành / chốt</strong> — không thể đặt hoặc chỉnh sửa thêm.
        </div>
      )}

      <CustomerOrderFlow slug={invoice.publicSlug} items={invoice.items} completed={invoice.completed} bank={bank} />
    </div>
  )
}
