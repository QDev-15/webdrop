'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { isValidHoangDungPhone } from '@/lib/hoangdungValidation'

export interface HoangDungBank {
  bankName: string
  bankCode: string
  accountNo: string
  accountName: string
}

interface Item {
  id: number
  name: string
  unitPrice: number
  unit: string
}

interface SavedOrder {
  id: number
  fullName: string
  note: string | null
  paid: boolean
  items: { itemId: number; quantity: number }[]
}

function formatThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export default function CustomerOrderFlow({
  slug,
  items,
  completed,
  bank,
}: {
  slug: string
  items: Item[]
  completed: boolean
  bank: HoangDungBank | null
}) {
  const [step, setStep] = useState<'phone' | 'order'>('phone')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const [saved, setSaved] = useState<SavedOrder | null>(null)
  const [fullName, setFullName] = useState('')
  const [quantities, setQuantities] = useState<Record<number, string>>({})
  const [note, setNote] = useState('')

  const priceById = useRef<Record<number, Item>>({})
  priceById.current = Object.fromEntries(items.map((it) => [it.id, it]))

  const calcAmount = (list: { itemId: number; quantity: number }[]) =>
    list.reduce((sum, it) => sum + (priceById.current[it.itemId]?.unitPrice ?? 0) * it.quantity, 0)

  // ── Payload / tổng từ form hiện tại ──
  const liveItems = items
    .map((it) => ({ itemId: it.id, quantity: parseInt(quantities[it.id] ?? '', 10) || 0 }))
    .filter((it) => it.quantity > 0)
  const liveQty = liveItems.reduce((s, it) => s + it.quantity, 0)
  const liveAmount = calcAmount(liveItems)

  const savedAmount = saved ? calcAmount(saved.items) : 0

  function prefillFrom(order: SavedOrder) {
    setFullName(order.fullName)
    setNote(order.note ?? '')
    const q: Record<number, string> = {}
    for (const oi of order.items) q[oi.itemId] = String(oi.quantity)
    setQuantities(q)
  }

  function resetForm() {
    setFullName('')
    setNote('')
    setQuantities({})
  }

  // ── Bước 1: nhập SĐT → tra cứu ──
  async function handleContinue(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMsg('')
    if (!isValidHoangDungPhone(phone)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${slug}/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Có lỗi xảy ra')
        return
      }
      if (data.order) {
        setSaved(data.order)
        prefillFrom(data.order)
      } else {
        setSaved(null)
        resetForm()
      }
      setStep('order')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setBusy(false)
    }
  }

  // ── Đặt mới / cập nhật ──
  async function handleSubmit() {
    setError('')
    setMsg('')
    if (!fullName.trim()) return setError('Vui lòng nhập họ tên')
    if (liveItems.length === 0) return setError('Vui lòng nhập số lượng cho ít nhất 1 mặt hàng')

    setBusy(true)
    try {
      const isUpdate = !!saved
      const url = isUpdate
        ? `/api/hoangdung/public/${slug}/orders/${saved!.id}`
        : `/api/hoangdung/public/${slug}/orders`
      const res = await fetch(url, {
        method: isUpdate ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim(), note: note.trim(), items: liveItems }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Có lỗi xảy ra')
        return
      }
      setSaved(data.order)
      prefillFrom(data.order)
      setMsg(isUpdate ? 'Đã cập nhật đơn' : 'Đặt hàng thành công')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!saved) return
    if (!window.confirm('Xóa đơn hàng của bạn?')) return
    setError('')
    setMsg('')
    setBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${slug}/orders/${saved.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Không xóa được')
        return
      }
      setSaved(null)
      resetForm()
      setMsg('Đã xóa đơn hàng')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setBusy(false)
    }
  }

  // ── Polling: tự cập nhật trạng thái "đã thanh toán" khi chủ/webhook xác nhận ──
  const pollPaid = useCallback(async () => {
    try {
      const res = await fetch(`/api/hoangdung/public/${slug}/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      })
      if (!res.ok) return
      const data = await res.json()
      if (data.order?.paid) {
        setSaved((cur) => (cur ? { ...cur, paid: true } : cur))
      }
    } catch { /* bỏ qua lỗi mạng tạm thời khi polling */ }
  }, [slug, phone])

  useEffect(() => {
    if (step !== 'order' || !saved || saved.paid || completed) return
    const id = setInterval(pollPaid, 5000)
    return () => clearInterval(id)
  }, [step, saved, completed, pollPaid])

  const phoneOk = isValidHoangDungPhone(phone)

  // ───────────────────────── Bước nhập SĐT ─────────────────────────
  if (step === 'phone') {
    return (
      <div className="mx-auto" style={{ maxWidth: 420 }}>
        <form onSubmit={handleContinue} className="card shadow-sm">
          <div className="card-body">
            <label className="form-label" htmlFor="cf-phone">Nhập số điện thoại để đặt hàng</label>
            <input
              id="cf-phone"
              type="tel"
              inputMode="tel"
              className="form-control form-control-lg"
              value={phone}
              maxLength={15}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0912345678"
              autoFocus
            />
            {error && <div className="alert alert-danger py-2 mt-2 mb-0">{error}</div>}
            <button type="submit" className="btn btn-success w-100 mt-3" disabled={!phoneOk || busy}>
              {busy ? 'Đang kiểm tra...' : 'Tiếp tục'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  // ───────────────────────── Màn order ─────────────────────────
  const formVisible = !completed && !(saved && saved.paid)
  const qrContent = saved ? `HD${saved.id}` : ''
  const qrUrl = bank && saved && savedAmount > 0
    ? `https://img.vietqr.io/image/${encodeURIComponent(bank.bankCode)}-${encodeURIComponent(bank.accountNo)}-compact2.jpg`
      + `?amount=${savedAmount}&addInfo=${encodeURIComponent(qrContent)}&accountName=${encodeURIComponent(bank.accountName)}`
    : null

  return (
    <div className="mx-auto" style={{ maxWidth: 560 }}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-link px-0" onClick={() => { setStep('phone'); setSaved(null); resetForm(); setError(''); setMsg('') }}>
          ← Đổi số điện thoại
        </button>
        <span className="small text-muted">SĐT: {phone.trim()}</span>
      </div>

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {error && <div className="alert alert-danger py-2">{error}</div>}

      {/* 1. Ô nhập tên (bắt buộc) */}
      <div className="mb-3">
        <label className="form-label" htmlFor="cf-name">Họ tên <span className="text-danger">*</span></label>
        <input
          id="cf-name"
          className="form-control"
          value={fullName}
          maxLength={100}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Nhập họ tên của bạn"
          disabled={!!saved && saved.paid}
        />
      </div>

      {/* 2. Thông tin đơn đã đặt */}
      {saved && (
        <div className="card bg-light mb-2">
          <div className="card-body py-2 px-3 small">
            <div className="fw-semibold mb-1">Đơn đã đặt</div>
            {saved.items.map((oi) => {
              const it = priceById.current[oi.itemId]
              if (!it) return null
              return (
                <span key={oi.itemId} className="d-inline-block me-3">
                  {it.name}: <strong>{oi.quantity}</strong> {it.unit}
                </span>
              )
            })}
            <div className="mt-1">Tổng SL: <strong>{saved.items.reduce((s, i) => s + i.quantity, 0)}</strong> · Thành tiền: <strong>{formatThousands(savedAmount)} đ</strong></div>
            {saved.note && <div className="text-muted mt-1">Ghi chú: {saved.note}</div>}
          </div>
        </div>
      )}

      {/* 3. Nút Sửa/Xóa (hoặc "Thanh toán thành công") — căn phải */}
      {saved && (
        <div className="d-flex justify-content-end gap-2 mb-3">
          {saved.paid ? (
            <span className="badge text-bg-success fs-6 py-2 px-3">✓ Thanh toán thành công</span>
          ) : (
            <>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={handleSubmit} disabled={busy || completed}>
                Sửa
              </button>
              <button type="button" className="btn btn-sm btn-outline-danger" onClick={handleDelete} disabled={busy || completed}>
                Xóa
              </button>
            </>
          )}
        </div>
      )}

      {/* 4-6. Phần đặt hàng: items + số lượng, tổng số & thành tiền, ghi chú */}
      {formVisible ? (
        <div className="card">
          <div className="card-body">
            <h6 className="card-title mb-3">{saved ? 'Sửa đơn hàng' : 'Đặt hàng'}</h6>
            <div className="row g-2">
              {items.map((item) => (
                <div className="col-6 col-md-3" key={item.id}>
                  <label className="form-label small" htmlFor={`cf-qty-${item.id}`}>{item.name} ({item.unit})</label>
                  <input
                    id={`cf-qty-${item.id}`}
                    type="number"
                    inputMode="numeric"
                    className="form-control"
                    min={0}
                    step={1}
                    placeholder="0"
                    value={quantities[item.id] ?? ''}
                    onChange={(e) => setQuantities((q) => ({ ...q, [item.id]: e.target.value }))}
                  />
                </div>
              ))}
            </div>

            {/* 5. Tổng số & thành tiền */}
            <div className="mt-3 p-2 bg-light rounded d-flex justify-content-between">
              <span>Tổng số lượng: <strong>{liveQty}</strong></span>
              <span>Thành tiền: <strong className="text-danger">{formatThousands(liveAmount)} đ</strong></span>
            </div>

            {/* 6. Ghi chú */}
            <div className="mt-3">
              <label className="form-label" htmlFor="cf-note">Ghi chú</label>
              <input
                id="cf-note"
                className="form-control"
                value={note}
                maxLength={300}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: 15 bánh mặn - 10 bánh chay"
              />
            </div>

            {/* Nút đặt (chỉ cho đơn MỚI — đơn đã có thì dùng nút "Sửa" ở trên) */}
            {!saved && (
              <button type="button" className="btn btn-success w-100 mt-3" onClick={handleSubmit} disabled={busy}>
                {busy ? 'Đang gửi...' : 'Đặt hàng'}
              </button>
            )}
          </div>
        </div>
      ) : (
        completed && !saved && <div className="alert alert-secondary">Đơn hàng đã chốt — không thể đặt thêm.</div>
      )}

      {/* 7. Mã QR thanh toán — khi chủ đã cấu hình ngân hàng và đơn chưa thanh toán */}
      {qrUrl && !saved!.paid && (
        <div className="card mt-3">
          <div className="card-body text-center">
            <h6 className="card-title">Quét QR để thanh toán <span className="text-danger">{formatThousands(savedAmount)} đ</span></h6>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="Mã QR thanh toán" style={{ maxWidth: 240, width: '100%' }} />
            <div className="small mt-2">{bank!.bankName} — {bank!.accountNo} — {bank!.accountName}</div>
            <div className="small text-muted">Nội dung chuyển khoản: <strong>{qrContent}</strong></div>
            <div className="small text-muted mt-1">Màn hình sẽ tự báo khi thanh toán được xác nhận.</div>
          </div>
        </div>
      )}
    </div>
  )
}
