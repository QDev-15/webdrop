'use client'

import { useEffect, useMemo, useState } from 'react'

export interface HoangDungInvoiceItemData {
  id: number
  name: string
  unitPrice: number
  unit: string
  targetQuantity: number
}

export interface HoangDungOrderRow {
  id: number
  fullName: string
  note: string | null
  items: { itemId: number; quantity: number }[]
}

export interface HoangDungInvoiceData {
  publicSlug: string
  title: string
  items: HoangDungInvoiceItemData[]
  orders: HoangDungOrderRow[]
}

function formatThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function tokenStorageKey(slug: string): string {
  return `hd_tokens_${slug}`
}

function loadMyTokens(slug: string): Record<number, string> {
  try {
    const raw = window.localStorage.getItem(tokenStorageKey(slug))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveMyToken(slug: string, orderId: number, token: string) {
  try {
    const current = loadMyTokens(slug)
    current[orderId] = token
    window.localStorage.setItem(tokenStorageKey(slug), JSON.stringify(current))
  } catch { /* localStorage không khả dụng — bỏ qua, chỉ mất khả năng tự xóa sau này */ }
}

export default function OrderBoard({ invoice: initialInvoice }: { invoice: HoangDungInvoiceData }) {
  const [invoice, setInvoice] = useState(initialInvoice)
  const [fullName, setFullName] = useState('')
  const [quantities, setQuantities] = useState<Record<number, string>>({})
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [myTokens, setMyTokens] = useState<Record<number, string>>({})

  useEffect(() => {
    setMyTokens(loadMyTokens(invoice.publicSlug))
  }, [invoice.publicSlug])

  const perItemOrdered = useMemo(() => {
    const totals: Record<number, number> = {}
    for (const item of invoice.items) totals[item.id] = 0
    for (const order of invoice.orders) {
      for (const oi of order.items) totals[oi.itemId] = (totals[oi.itemId] ?? 0) + oi.quantity
    }
    return totals
  }, [invoice])

  const grandTotal = invoice.items.reduce(
    (sum, item) => sum + (perItemOrdered[item.id] ?? 0) * item.unitPrice,
    0
  )

  function quantityFor(order: HoangDungOrderRow, itemId: number): number | null {
    const found = order.items.find((oi) => oi.itemId === itemId)
    return found ? found.quantity : null
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!fullName.trim()) return setError('Vui lòng nhập họ tên')

    const itemsPayload = invoice.items.map((item) => {
      const raw = quantities[item.id]
      const qty = raw ? parseInt(raw, 10) : 0
      return { itemId: item.id, quantity: Number.isFinite(qty) && qty > 0 ? qty : 0 }
    })
    if (itemsPayload.every((it) => it.quantity === 0)) {
      return setError('Vui lòng nhập số lượng cho ít nhất 1 mặt hàng')
    }

    setSaving(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${invoice.publicSlug}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: fullName.trim(), note: note.trim(), items: itemsPayload }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Có lỗi xảy ra')
        return
      }
      setInvoice((inv) => ({ ...inv, orders: [...inv.orders, data.order] }))
      saveMyToken(invoice.publicSlug, data.order.id, data.token)
      setMyTokens((m) => ({ ...m, [data.order.id]: data.token }))
      setFullName('')
      setQuantities({})
      setNote('')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(orderId: number) {
    const token = myTokens[orderId]
    if (!token) return
    if (!window.confirm('Xóa dòng đặt hàng này?')) return

    const res = await fetch(`/api/hoangdung/public/${invoice.publicSlug}/orders/${orderId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    if (res.ok) {
      setInvoice((inv) => ({ ...inv, orders: inv.orders.filter((o) => o.id !== orderId) }))
    }
  }

  return (
    <div className="container py-4" style={{ maxWidth: 960 }}>
      <h1 className="text-center fw-bold text-danger mb-1 h2">{invoice.title}</h1>
      <p className="text-center text-muted mb-4">
        {invoice.items.map((it) => (
          <span key={it.id} className="d-inline-block me-3">
            {it.name}: <strong>{formatThousands(it.unitPrice)} đ</strong>/{it.unit} (mục tiêu {it.targetQuantity})
          </span>
        ))}
      </p>

      <div className="table-responsive">
        <table className="table table-bordered bg-white align-middle">
          <thead className="table-light">
            <tr className="text-center">
              <th style={{ width: 50 }}>STT</th>
              <th>Họ Tên</th>
              {invoice.items.map((item) => (
                <th key={item.id} style={{ minWidth: 110 }}>{item.name} ({item.unit})</th>
              ))}
              <th>Ghi chú</th>
              <th style={{ width: 50 }}></th>
            </tr>
          </thead>
          <tbody>
            {invoice.orders.length === 0 && (
              <tr><td colSpan={invoice.items.length + 4} className="text-center text-muted py-3">Chưa có ai đặt hàng</td></tr>
            )}
            {invoice.orders.map((o, idx) => (
              <tr key={o.id}>
                <td className="text-center">{idx + 1}</td>
                <td>{o.fullName}</td>
                {invoice.items.map((item) => (
                  <td key={item.id} className="text-center">{quantityFor(o, item.id) ?? ''}</td>
                ))}
                <td>{o.note}</td>
                <td className="text-center">
                  {myTokens[o.id] && (
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-danger p-0"
                      title="Xóa"
                      onClick={() => handleDelete(o.id)}
                    >
                      ✕
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="table-light fw-semibold">
              <td colSpan={2} className="text-end">Tổng cộng</td>
              {invoice.items.map((item) => (
                <td key={item.id} className="text-center">{perItemOrdered[item.id] ?? 0}</td>
              ))}
              <td colSpan={2}>{formatThousands(grandTotal)} đ</td>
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
                  maxLength={100}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Cô Lụa k3"
                  required
                />
              </div>
              {invoice.items.map((item) => (
                <div className="col-md-2" key={item.id}>
                  <label className="form-label" htmlFor={`order-qty-${item.id}`}>{item.name}</label>
                  <input
                    id={`order-qty-${item.id}`}
                    type="number"
                    className="form-control"
                    min={0}
                    step={1}
                    placeholder="0"
                    value={quantities[item.id] ?? ''}
                    onChange={(e) => setQuantities((q) => ({ ...q, [item.id]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="col-md-4">
                <label className="form-label" htmlFor="order-note">Ghi chú</label>
                <input
                  id="order-note"
                  className="form-control"
                  value={note}
                  maxLength={300}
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
