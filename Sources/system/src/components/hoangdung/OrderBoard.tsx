'use client'

import { useState } from 'react'

export interface HoangDungOrderRow {
  id: number
  fullName: string
  quantity: number
  note: string | null
}

export interface HoangDungInvoiceData {
  id: number
  title: string
  unitPrice: number
  unit: string
  totalQuantity: number
  orders: HoangDungOrderRow[]
}

function formatThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export default function OrderBoard({ invoice: initialInvoice }: { invoice: HoangDungInvoiceData }) {
  const [invoice, setInvoice] = useState(initialInvoice)
  const [fullName, setFullName] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const totalOrdered = invoice.orders.reduce((sum, o) => sum + o.quantity, 0)
  const totalCollected = invoice.orders.reduce((sum, o) => sum + o.quantity * invoice.unitPrice, 0)

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!fullName.trim()) return setError('Vui lòng nhập họ tên')
    if (!Number.isInteger(quantity) || quantity < 1) return setError('Số lượng phải từ 1 trở lên')

    setSaving(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${invoice.id}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: fullName.trim(), quantity, note: note.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Có lỗi xảy ra')
        return
      }
      setInvoice((inv) => ({ ...inv, orders: [...inv.orders, data.order] }))
      setFullName('')
      setQuantity(1)
      setNote('')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(orderId: number) {
    if (!window.confirm('Xóa dòng đặt hàng này?')) return
    const res = await fetch(`/api/hoangdung/public/${invoice.id}/orders/${orderId}`, { method: 'DELETE' })
    if (res.ok) {
      setInvoice((inv) => ({ ...inv, orders: inv.orders.filter((o) => o.id !== orderId) }))
    }
  }

  return (
    <div className="container py-4" style={{ maxWidth: 820 }}>
      <h2 className="text-center fw-bold text-danger mb-1">{invoice.title}</h2>
      <p className="text-center text-muted mb-4">
        Đơn giá: <strong>{formatThousands(invoice.unitPrice)} đ</strong> / {invoice.unit}
        {' · '}Mục tiêu: <strong>{invoice.totalQuantity}</strong> {invoice.unit}
        {' · '}Thành tiền dự kiến: <strong>{formatThousands(invoice.unitPrice * invoice.totalQuantity)} đ</strong>
      </p>

      <div className="table-responsive">
        <table className="table table-bordered bg-white align-middle">
          <thead className="table-light">
            <tr className="text-center">
              <th style={{ width: 50 }}>STT</th>
              <th>Họ Tên</th>
              <th style={{ width: 140 }}>Số lượng ({invoice.unit})</th>
              <th>Ghi chú</th>
              <th style={{ width: 50 }}></th>
            </tr>
          </thead>
          <tbody>
            {invoice.orders.length === 0 && (
              <tr><td colSpan={5} className="text-center text-muted py-3">Chưa có ai đặt hàng</td></tr>
            )}
            {invoice.orders.map((o, idx) => (
              <tr key={o.id}>
                <td className="text-center">{idx + 1}</td>
                <td>{o.fullName}</td>
                <td className="text-center">{o.quantity}</td>
                <td>{o.note}</td>
                <td className="text-center">
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-danger p-0"
                    title="Xóa"
                    onClick={() => handleDelete(o.id)}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="table-light fw-semibold">
              <td colSpan={2} className="text-end">Tổng cộng</td>
              <td className="text-center">{totalOrdered} {invoice.unit}</td>
              <td colSpan={2}>{formatThousands(totalCollected)} đ</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="card mt-3">
        <div className="card-body">
          <h6 className="card-title mb-3">Đặt hàng</h6>
          <form onSubmit={handleAdd}>
            {error && <div className="alert alert-danger py-2">{error}</div>}
            <div className="row g-2">
              <div className="col-md-4">
                <label className="form-label" htmlFor="order-name">Họ tên</label>
                <input
                  id="order-name"
                  className="form-control"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Cô Lụa k3"
                  required
                />
              </div>
              <div className="col-md-2">
                <label className="form-label" htmlFor="order-qty">Số lượng</label>
                <input
                  id="order-qty"
                  type="number"
                  className="form-control"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label" htmlFor="order-note">Ghi chú</label>
                <input
                  id="order-note"
                  className="form-control"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: 15 bánh mặn - 10 bánh chay"
                />
              </div>
              <div className="col-md-2 d-flex align-items-end">
                <button type="submit" className="btn btn-success w-100" disabled={saving}>
                  {saving ? 'Đang gửi...' : 'Đặt hàng'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
