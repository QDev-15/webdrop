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
  cancelled: boolean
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
  showAllOrders = false,
}: {
  slug: string
  items: Item[]
  completed: boolean
  bank: HoangDungBank | null
  showAllOrders?: boolean
}) {
  const [step, setStep] = useState<'phone' | 'order'>('phone')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const [orders, setOrders] = useState<SavedOrder[]>([])
  // showAllOrders: đơn của TẤT CẢ mọi người (view-only trừ đơn nằm trong `orders` ở trên).
  const [allOrders, setAllOrders] = useState<SavedOrder[]>([])
  // null = xem danh sách; 'new' = đang tạo đơn mới; number = đang sửa đơn id đó
  const [editing, setEditing] = useState<null | 'new' | number>(null)
  const [fullName, setFullName] = useState('')
  const [quantities, setQuantities] = useState<Record<number, string>>({})
  const [note, setNote] = useState('')

  const priceById = useRef<Record<number, Item>>({})
  priceById.current = Object.fromEntries(items.map((it) => [it.id, it]))

  const calcAmount = (list: { itemId: number; quantity: number }[]) =>
    list.reduce((sum, it) => sum + (priceById.current[it.itemId]?.unitPrice ?? 0) * it.quantity, 0)

  // Payload / tổng từ form hiện tại
  const liveItems = items
    .map((it) => ({ itemId: it.id, quantity: parseInt(quantities[it.id] ?? '', 10) || 0 }))
    .filter((it) => it.quantity > 0)
  const liveQty = liveItems.reduce((s, it) => s + it.quantity, 0)
  const liveAmount = calcAmount(liveItems)

  // Nút "Tạo thêm đơn" chỉ hiện khi MỌI đơn đều đã thanh toán HOẶC đã bị hủy. Còn 1 đơn
  // vừa chưa thanh toán vừa chưa bị hủy (đơn "đang treo") thì khóa, phải xử lý đơn đó trước.
  const hasUnpaid = orders.some((o) => !o.paid && !o.cancelled)
  const canCreate = !completed && !hasUnpaid

  function resetForm() {
    setFullName('')
    setNote('')
    setQuantities({})
  }
  function startCreate() {
    setEditing('new'); resetForm(); setError(''); setMsg('')
  }
  function startEdit(o: SavedOrder) {
    setEditing(o.id)
    setFullName(o.fullName)
    setNote(o.note ?? '')
    const q: Record<number, string> = {}
    for (const oi of o.items) q[oi.itemId] = String(oi.quantity)
    setQuantities(q)
    setError(''); setMsg('')
  }
  function backToList() {
    setEditing(null); setError('')
  }

  async function fetchOrders(): Promise<SavedOrder[] | null> {
    const res = await fetch(`/api/hoangdung/public/${slug}/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phone.trim() }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return (data.orders ?? []) as SavedOrder[]
  }

  // Đơn của TẤT CẢ mọi người cho hóa đơn này (không có SĐT, chỉ dùng để hiển thị view-only).
  async function fetchAllOrders(): Promise<SavedOrder[] | null> {
    const res = await fetch(`/api/hoangdung/public/${slug}`)
    if (!res.ok) return null
    const data = await res.json()
    return (data.invoice?.orders ?? null) as SavedOrder[] | null
  }

  // fetchAllOrders lỗi mạng/5xx (hiếm): ưu tiên giữ bản cũ (board chỉ hơi cũ, tự khỏi ở lần
  // poll kế tiếp) — chỉ khi CHƯA từng có dữ liệu (lần tải đầu) mới fallback về `list` (đơn
  // của chính mình), để tránh board trống trơn làm người dùng tưởng mất đơn/QR của họ.
  function applyAllOrders(all: SavedOrder[] | null, list: SavedOrder[]) {
    setAllOrders((prev) => all ?? (prev.length ? prev : list))
  }

  // Bước 1: nhập SĐT → tra cứu
  async function handleContinue(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setMsg('')
    if (!isValidHoangDungPhone(phone)) return
    setBusy(true)
    try {
      const [list, all] = await Promise.all([
        fetchOrders(),
        showAllOrders ? fetchAllOrders() : Promise.resolve(null),
      ])
      if (list === null) { setError('Có lỗi xảy ra'); return }
      setOrders(list)
      if (showAllOrders) applyAllOrders(all, list)
      // Chưa có đơn nào + đang mở nhận đơn → vào thẳng form đặt mới
      setEditing(list.length === 0 && !completed ? 'new' : null)
      setStep('order')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setBusy(false)
    }
  }

  async function reload() {
    const [list, all] = await Promise.all([
      fetchOrders(),
      showAllOrders ? fetchAllOrders() : Promise.resolve(null),
    ])
    if (list) setOrders(list)
    if (showAllOrders && list) applyAllOrders(all, list)
  }

  // Đặt mới / cập nhật
  async function handleSubmit() {
    setError(''); setMsg('')
    if (!fullName.trim()) return setError('Vui lòng nhập họ tên')
    if (liveItems.length === 0) return setError('Vui lòng nhập số lượng cho ít nhất 1 mặt hàng')

    setBusy(true)
    try {
      const isUpdate = typeof editing === 'number'
      const url = isUpdate
        ? `/api/hoangdung/public/${slug}/orders/${editing}`
        : `/api/hoangdung/public/${slug}/orders`
      const res = await fetch(url, {
        method: isUpdate ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim(), note: note.trim(), items: liveItems }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Có lỗi xảy ra'); return }
      await reload()
      setEditing(null)
      setMsg(isUpdate ? 'Đã cập nhật đơn' : 'Đặt hàng thành công')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(orderId: number) {
    if (!window.confirm('Xóa đơn hàng này?')) return
    setError(''); setMsg('')
    setBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${slug}/orders/${orderId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'Không xóa được'); return }
      await reload()
      setEditing(null)
      setMsg('Đã xóa đơn hàng')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setBusy(false)
    }
  }

  // Polling: tự cập nhật trạng thái "đã thanh toán" khi chủ/webhook xác nhận.
  // Chế độ showAllOrders luôn poll khi đang ở màn order (board của người khác cũng cần cập
  // nhật theo thời gian thực, không chỉ phụ thuộc đơn CỦA MÌNH còn chưa trả hay không).
  const pollRef = useRef(reload)
  pollRef.current = reload
  useEffect(() => {
    if (step !== 'order') return
    if (!showAllOrders && !hasUnpaid) return
    const id = setInterval(() => pollRef.current(), 5000)
    return () => clearInterval(id)
  }, [step, hasUnpaid, showAllOrders])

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

  // ───────────────────────── Form đặt / sửa 1 đơn ─────────────────────────
  const renderForm = () => (
    <div className="card">
      <div className="card-body">
        <h6 className="card-title mb-3">{editing === 'new' ? 'Đặt đơn mới' : 'Sửa đơn hàng'}</h6>

        <div className="mb-3">
          <label className="form-label" htmlFor="cf-name">Họ tên <span className="text-danger">*</span></label>
          <input
            id="cf-name"
            className="form-control"
            value={fullName}
            maxLength={100}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nhập họ tên của bạn"
          />
        </div>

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

        <div className="mt-3 p-2 bg-light rounded d-flex justify-content-between">
          <span>Tổng số lượng: <strong>{liveQty}</strong></span>
          <span>Thành tiền: <strong className="text-danger">{formatThousands(liveAmount)} đ</strong></span>
        </div>

        <div className="mt-3">
          <label className="form-label" htmlFor="cf-note">Ghi chú</label>
          <input
            id="cf-note"
            className="form-control"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Giao trước 17h thứ 6"
          />
        </div>

        <div className="d-flex gap-2 mt-3">
          <button type="button" className="btn btn-success flex-grow-1" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Đang gửi...' : editing === 'new' ? 'Đặt hàng' : 'Cập nhật đơn'}
          </button>
          {orders.length > 0 && (
            <button type="button" className="btn btn-outline-secondary" onClick={backToList} disabled={busy}>
              Quay lại
            </button>
          )}
        </div>
      </div>
    </div>
  )

  // ───────────────────────── 1 thẻ đơn (trong danh sách) ─────────────────────────
  const renderOrderCard = (o: SavedOrder, idx: number) => {
    const amount = calcAmount(o.items)
    const qrContent = `HD${o.id}`
    const qrUrl = bank && !o.paid && !o.cancelled && amount > 0
      ? `https://img.vietqr.io/image/${encodeURIComponent(bank.bankCode)}-${encodeURIComponent(bank.accountNo)}-compact2.jpg`
        + `?amount=${amount}&addInfo=${encodeURIComponent(qrContent)}&accountName=${encodeURIComponent(bank.accountName)}`
      : null

    return (
      <div className={`card mb-3${o.cancelled ? ' opacity-75' : ''}`} key={o.id}>
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-start">
            <div className={`fw-semibold${o.cancelled ? ' text-decoration-line-through' : ''}`}>
              Đơn #{idx + 1} — {o.fullName}
              {showAllOrders && <span className="badge text-bg-primary ms-2">Của bạn</span>}
            </div>
            {o.cancelled
              ? <span className="badge text-bg-secondary">Đã hủy</span>
              : o.paid && <span className="badge text-bg-success">✓ Đã thanh toán</span>}
          </div>

          <div className="small mt-2">
            {o.items.map((oi) => {
              const it = priceById.current[oi.itemId]
              if (!it) return null
              return (
                <span key={oi.itemId} className="d-inline-block me-3">
                  {it.name}: <strong>{oi.quantity}</strong> {it.unit}
                </span>
              )
            })}
          </div>
          <div className="mt-1">
            Tổng SL: <strong>{o.items.reduce((s, i) => s + i.quantity, 0)}</strong>
            {' · '}Thành tiền: <strong>{formatThousands(amount)} đ</strong>
          </div>
          {o.note && <div className="text-muted small mt-1">Ghi chú: {o.note}</div>}

          {o.cancelled && (
            <div className="text-muted small mt-2">Đơn này đã bị hủy. Bạn có thể tạo đơn mới bên dưới.</div>
          )}

          {/* Đơn chưa thanh toán (và chưa hủy): cho Sửa/Xóa + QR. Đã thanh toán / đã hủy: chỉ hiển thị. */}
          {!o.paid && !o.cancelled && (
            <>
              <div className="d-flex justify-content-end gap-2 mt-2">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => startEdit(o)} disabled={busy || completed}>
                  Sửa
                </button>
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(o.id)} disabled={busy || completed}>
                  Xóa
                </button>
              </div>

              {qrUrl && (
                <div className="text-center border-top mt-3 pt-3">
                  <h6>Quét QR để thanh toán <span className="text-danger">{formatThousands(amount)} đ</span></h6>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrUrl} alt="Mã QR thanh toán" style={{ maxWidth: 220, width: '100%' }} />
                  <div className="small mt-2">{bank!.bankName} — {bank!.accountNo} — {bank!.accountName}</div>
                  <div className="small text-muted">Nội dung chuyển khoản: <strong>{qrContent}</strong></div>
                  <div className="small text-muted mt-1">Màn hình sẽ tự báo khi thanh toán được xác nhận.</div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    )
  }

  // ───────────────────────── 1 thẻ đơn của NGƯỜI KHÁC (chỉ hiện khi showAllOrders — view-only) ─────────────────────────
  const renderOtherOrderCard = (o: SavedOrder, idx: number) => {
    const amount = calcAmount(o.items)
    return (
      <div className={`card mb-3 bg-light${o.cancelled ? ' opacity-75' : ''}`} key={o.id}>
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-start">
            <div className={`fw-semibold${o.cancelled ? ' text-decoration-line-through' : ''}`}>
              Đơn #{idx + 1} — {o.fullName}
            </div>
            {o.cancelled
              ? <span className="badge text-bg-secondary">Đã hủy</span>
              : o.paid
                ? <span className="badge text-bg-success">✓ Đã thanh toán</span>
                : <span className="badge text-bg-warning text-dark">Chưa thanh toán</span>}
          </div>

          <div className="small mt-2">
            {o.items.map((oi) => {
              const it = priceById.current[oi.itemId]
              if (!it) return null
              return (
                <span key={oi.itemId} className="d-inline-block me-3">
                  {it.name}: <strong>{oi.quantity}</strong> {it.unit}
                </span>
              )
            })}
          </div>
          <div className="mt-1">
            Tổng SL: <strong>{o.items.reduce((s, i) => s + i.quantity, 0)}</strong>
            {' · '}Thành tiền: <strong>{formatThousands(amount)} đ</strong>
          </div>
          {o.note && <div className="text-muted small mt-1">Ghi chú: {o.note}</div>}
        </div>
      </div>
    )
  }

  // showAllOrders: gộp đơn CỦA MÌNH (editable) + đơn CỦA MỌI NGƯỜI (view-only), theo đúng thứ
  // tự đã trả về từ server (createdAt asc) — không showAllOrders thì giữ nguyên chỉ `orders`.
  const ownIds = new Set(orders.map((o) => o.id))
  const boardList = showAllOrders ? allOrders : orders

  // ───────────────────────── Màn order ─────────────────────────
  return (
    <div className="mx-auto" style={{ maxWidth: 560 }}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <button
          type="button"
          className="btn btn-sm btn-link px-0"
          onClick={() => { setStep('phone'); setOrders([]); setAllOrders([]); setEditing(null); resetForm(); setError(''); setMsg('') }}
        >
          ← Đổi số điện thoại
        </button>
        <span className="small text-muted">SĐT: {phone.trim()}</span>
      </div>

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {error && <div className="alert alert-danger py-2">{error}</div>}

      {editing !== null ? (
        renderForm()
      ) : (
        <>
          {orders.length === 0 && completed && (
            <div className="alert alert-secondary">Đơn hàng đã chốt — không thể đặt thêm.</div>
          )}

          {boardList.map((o, idx) => (ownIds.has(o.id) ? renderOrderCard(o, idx) : renderOtherOrderCard(o, idx)))}

          {canCreate && (
            <button type="button" className="btn btn-success w-100" onClick={startCreate} disabled={busy}>
              {orders.some((o) => !o.cancelled) ? '➕ Tạo thêm đơn' : 'Đặt hàng'}
            </button>
          )}

          {hasUnpaid && !completed && (
            <div className="small text-muted mt-2 text-center">
              Bạn cần thanh toán (hoặc nhờ chủ hủy) đơn chưa trả ở trên trước khi đặt đơn mới.
            </div>
          )}
        </>
      )}
    </div>
  )
}
