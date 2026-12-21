'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { formatThousands } from './OrderBoard'

export interface OwnerItem {
  id: number
  name: string
  unitPrice: number
  unit: string
}

export interface OwnerOrderRow {
  id: number
  fullName: string
  phone?: string | null
  note: string | null
  paid: boolean
  paidVia?: string | null
  paidAmount?: number | null
  items: { itemId: number; quantity: number }[]
}

export interface OwnerInvoiceData {
  id: number
  publicSlug: string
  title: string
  completed: boolean
  items: OwnerItem[]
  orders: OwnerOrderRow[]
}

// ─── Trang CHI TIẾT (chỉ chủ, route riêng owner-gated): xem toàn bộ đơn + tổng tiền +
//     thanh toán + HỦY đơn đặt nhầm + CHỐT đơn (khóa đặt thêm). Giao dịch SePay hiện badge
//     xanh "SePay + số tiền" (ẩn checkbox), còn lại tích tay bằng checkbox. ───
export default function OwnerDetailBoard({ invoice: initial }: { invoice: OwnerInvoiceData }) {
  const [invoice, setInvoice] = useState(initial)
  const [busy, setBusy] = useState(false)

  const priceOf = useMemo(() => {
    const map: Record<number, number> = {}
    for (const it of invoice.items) map[it.id] = it.unitPrice
    return map
  }, [invoice.items])

  const perItemOrdered = useMemo(() => {
    const totals: Record<number, number> = {}
    for (const item of invoice.items) totals[item.id] = 0
    for (const order of invoice.orders) {
      for (const oi of order.items) totals[oi.itemId] = (totals[oi.itemId] ?? 0) + oi.quantity
    }
    return totals
  }, [invoice])

  const grandTotal = invoice.items.reduce((sum, item) => sum + (perItemOrdered[item.id] ?? 0) * item.unitPrice, 0)
  const paidCount = invoice.orders.filter((o) => o.paid).length

  function orderTotal(o: OwnerOrderRow): number {
    return o.items.reduce((sum, oi) => sum + oi.quantity * (priceOf[oi.itemId] ?? 0), 0)
  }

  function quantityFor(order: OwnerOrderRow, itemId: number): number | null {
    const found = order.items.find((oi) => oi.itemId === itemId)
    return found ? found.quantity : null
  }

  async function handleTogglePaid(order: OwnerOrderRow) {
    if (order.paidVia === 'sepay') return // giao dịch SePay: không cho tích tay
    const next = !order.paid
    setInvoice((inv) => ({
      ...inv,
      orders: inv.orders.map((o) => (o.id === order.id ? { ...o, paid: next, paidVia: next ? 'manual' : null } : o)),
    }))
    const res = await fetch(`/api/hoangdung/public/${invoice.publicSlug}/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paid: next }),
    })
    if (!res.ok) {
      setInvoice((inv) => ({
        ...inv,
        orders: inv.orders.map((o) => (o.id === order.id ? { ...o, paid: order.paid, paidVia: order.paidVia ?? null } : o)),
      }))
    }
  }

  // Hủy đơn đặt nhầm — xóa hẳn đơn con. Người đặt chỉ có thể tạo đơn mới (không khôi phục được).
  async function handleCancelOrder(order: OwnerOrderRow) {
    if (!window.confirm(`Hủy đơn của "${order.fullName}"? Người đặt sẽ phải tạo đơn mới nếu cần.`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${invoice.publicSlug}/orders/${order.id}`, { method: 'DELETE' })
      if (res.ok) {
        setInvoice((inv) => ({ ...inv, orders: inv.orders.filter((o) => o.id !== order.id) }))
      } else {
        const d = await res.json().catch(() => ({}))
        alert(d.error || 'Không hủy được đơn')
      }
    } finally {
      setBusy(false)
    }
  }

  // Chốt / mở lại đơn lớn. Khi chốt (completed=true): khách không đặt thêm/sửa/xóa được.
  async function handleToggleComplete() {
    const next = !invoice.completed
    if (!window.confirm(next
      ? 'Chốt đơn? Sau khi chốt, khách sẽ KHÔNG đặt thêm hoặc sửa đơn được nữa.'
      : 'Mở lại để khách tiếp tục đặt/sửa đơn?')) return
    setBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/invoices/${invoice.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: next }),
      })
      if (res.ok) {
        setInvoice((inv) => ({ ...inv, completed: next }))
      } else {
        const d = await res.json().catch(() => ({}))
        alert(d.error || 'Không đổi được trạng thái')
      }
    } finally {
      setBusy(false)
    }
  }

  // Ô "Đã thanh toán": SePay → badge xanh + số tiền (ẩn checkbox); còn lại → checkbox tích tay.
  const renderPaidCell = (o: OwnerOrderRow) => {
    if (o.paidVia === 'sepay') {
      const amt = o.paidAmount ?? orderTotal(o)
      return (
        <span className="badge text-bg-success" title="Đã thanh toán qua SePay">
          ✓ SePay {formatThousands(amt)} đ
        </span>
      )
    }
    return (
      <div className="form-check d-flex justify-content-center m-0">
        <input
          className="form-check-input"
          type="checkbox"
          checked={o.paid}
          onChange={() => handleTogglePaid(o)}
          title="Đánh dấu đã thanh toán"
          style={{ cursor: 'pointer' }}
        />
      </div>
    )
  }

  const renderCancelBtn = (o: OwnerOrderRow) => (
    <button
      type="button"
      className="btn btn-sm btn-outline-danger"
      onClick={() => handleCancelOrder(o)}
      disabled={busy}
      title="Hủy đơn này"
    >
      Hủy
    </button>
  )

  return (
    <div className="container py-4" style={{ maxWidth: 1100 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <Link href="/hoangdung-tieuhoc-xuandinh" className="btn btn-sm btn-outline-secondary">
          ← Về danh sách hóa đơn
        </Link>
        <div className="d-flex align-items-center gap-2">
          {invoice.completed
            ? <span className="badge text-bg-success">Đã chốt</span>
            : <span className="badge text-bg-secondary">Đang nhận đơn</span>}
          <button
            type="button"
            className={`btn btn-sm ${invoice.completed ? 'btn-outline-warning' : 'btn-success'}`}
            onClick={handleToggleComplete}
            disabled={busy}
          >
            {invoice.completed ? 'Mở lại' : 'Chốt đơn'}
          </button>
        </div>
      </div>

      <h1 className="text-center fw-bold text-danger mb-1 h3">{invoice.title}</h1>
      <p className="text-center text-muted mb-3">
        {invoice.items.map((it) => (
          <span key={it.id} className="d-inline-block me-3">
            {it.name}: <strong>{formatThousands(it.unitPrice)} đ</strong>/{it.unit}
          </span>
        ))}
      </p>

      {invoice.completed && (
        <div className="alert alert-success text-center py-2" role="alert">
          ✅ Đơn hàng đã <strong>chốt</strong> — khách không thể đặt/sửa thêm. Bấm "Mở lại" nếu muốn nhận tiếp.
        </div>
      )}

      {/* Desktop: bảng */}
      <div className="table-responsive d-none d-lg-block">
        <table className="table table-bordered bg-white align-middle">
          <thead className="table-light">
            <tr className="text-center">
              <th style={{ width: 50 }}>STT</th>
              <th>Họ Tên</th>
              {invoice.items.map((item) => (
                <th key={item.id} style={{ minWidth: 80 }}>{item.name} ({item.unit})</th>
              ))}
              <th style={{ minWidth: 110 }}>Tổng tiền</th>
              <th>Ghi chú</th>
              <th style={{ width: 150 }}>Đã thanh toán</th>
              <th style={{ width: 80 }}>Hủy đơn</th>
            </tr>
          </thead>
          <tbody>
            {invoice.orders.length === 0 && (
              <tr><td colSpan={invoice.items.length + 6} className="text-center text-muted py-3">Chưa có ai đặt hàng</td></tr>
            )}
            {invoice.orders.map((o, idx) => (
              <tr key={o.id}>
                <td className="text-center">{idx + 1}</td>
                <td>
                  {o.fullName}
                  {o.phone && <div className="small text-muted">{o.phone}</div>}
                </td>
                {invoice.items.map((item) => (
                  <td key={item.id} className="text-center">{quantityFor(o, item.id) ?? ''}</td>
                ))}
                <td className="text-end fw-semibold">{formatThousands(orderTotal(o))} đ</td>
                <td>{o.note}</td>
                <td className="text-center">{renderPaidCell(o)}</td>
                <td className="text-center">{renderCancelBtn(o)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="table-light fw-semibold">
              <td colSpan={2} className="text-end">Tổng cộng</td>
              {invoice.items.map((item) => (
                <td key={item.id} className="text-center">{perItemOrdered[item.id] ?? 0}</td>
              ))}
              <td className="text-end">{formatThousands(grandTotal)} đ</td>
              <td></td>
              <td className="text-center">{paidCount}/{invoice.orders.length}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile: thẻ */}
      <div className="d-lg-none">
        {invoice.orders.length === 0 && <div className="text-center text-muted py-3">Chưa có ai đặt hàng</div>}
        {invoice.orders.map((o, idx) => (
          <div className="card mb-2 shadow-sm" key={o.id}>
            <div className="card-body py-2 px-3">
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <div className="fw-semibold">{idx + 1}. {o.fullName}</div>
                  {o.phone && <div className="small text-muted">{o.phone}</div>}
                </div>
                <div className="flex-shrink-0 d-flex flex-column align-items-end gap-1">
                  {renderPaidCell(o)}
                  {renderCancelBtn(o)}
                </div>
              </div>
              <div className="small mt-1">
                {invoice.items.map((item) => {
                  const qty = quantityFor(o, item.id)
                  if (!qty) return null
                  return (
                    <span key={item.id} className="d-inline-block me-3">
                      {item.name}: <strong>{qty}</strong> {item.unit}
                    </span>
                  )
                })}
              </div>
              <div className="mt-1">Tổng tiền: <strong>{formatThousands(orderTotal(o))} đ</strong></div>
              {o.note && <div className="text-muted small mt-1">Ghi chú: {o.note}</div>}
            </div>
          </div>
        ))}
        {invoice.orders.length > 0 && (
          <div className="card mb-2 bg-light">
            <div className="card-body py-2 px-3 small">
              <div className="fw-semibold mb-1">Tổng cộng</div>
              {invoice.items.map((item) => (
                <span key={item.id} className="d-inline-block me-3">
                  {item.name}: <strong>{perItemOrdered[item.id] ?? 0}</strong> {item.unit}
                </span>
              ))}
              <div className="mt-1">
                Thành tiền: <strong>{formatThousands(grandTotal)} đ</strong>
                {' · '}Đã TT: <strong>{paidCount}/{invoice.orders.length}</strong> đơn
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
