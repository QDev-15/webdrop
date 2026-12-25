'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { formatThousands } from './OrderBoard'
import type { HoangDungBank } from './CustomerOrderFlow'
import { downloadXlsx, safeFileName, type XlsxCell } from '@/lib/hoangdungXlsx'
import { printHtml, buildTableHtml, escapeHtml } from '@/lib/hoangdungPrint'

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
  cancelled: boolean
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

// ─── Trang CHI TIẾT (chỉ chủ, route riêng owner-gated): xem toàn bộ đơn + 1 cột "Thao tác" gộp
//     (QR / Thanh toán / Hủy). Chủ có thể đặt đơn hộ khách ngay tại đây. Giao dịch đã trả qua
//     SePay hiện badge "Sepayed" và ẩn mọi nút. Poll trạng thái để bắt thanh toán QR tự động. ───
export default function OwnerDetailBoard({ invoice: initial, bank, alias }: { invoice: OwnerInvoiceData; bank: HoangDungBank | null; alias: string }) {
  const [invoice, setInvoice] = useState(initial)
  const [busy, setBusy] = useState(false)

  // QR modal + chia sẻ
  const [qrFor, setQrFor] = useState<OwnerOrderRow | null>(null)
  const [shareMsg, setShareMsg] = useState('')

  // Form chủ đặt đơn hộ khách
  const [showCreate, setShowCreate] = useState(false)
  const [cName, setCName] = useState('')
  const [cQty, setCQty] = useState<Record<number, string>>({})
  const [cNote, setCNote] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [createErr, setCreateErr] = useState('')

  const priceOf = useMemo(() => {
    const map: Record<number, number> = {}
    for (const it of invoice.items) map[it.id] = it.unitPrice
    return map
  }, [invoice.items])

  // Đơn đã hủy KHÔNG tính vào tổng số lượng, tổng tiền, hay tỉ lệ đã thanh toán.
  const activeOrders = useMemo(() => invoice.orders.filter((o) => !o.cancelled), [invoice.orders])

  const perItemOrdered = useMemo(() => {
    const totals: Record<number, number> = {}
    for (const item of invoice.items) totals[item.id] = 0
    for (const order of activeOrders) {
      for (const oi of order.items) totals[oi.itemId] = (totals[oi.itemId] ?? 0) + oi.quantity
    }
    return totals
  }, [activeOrders, invoice.items])

  const grandTotal = invoice.items.reduce((sum, item) => sum + (perItemOrdered[item.id] ?? 0) * item.unitPrice, 0)
  const paidCount = activeOrders.filter((o) => o.paid).length

  function orderTotal(o: OwnerOrderRow): number {
    return o.items.reduce((sum, oi) => sum + oi.quantity * (priceOf[oi.itemId] ?? 0), 0)
  }

  function quantityFor(order: OwnerOrderRow, itemId: number): number | null {
    const found = order.items.find((oi) => oi.itemId === itemId)
    return found ? found.quantity : null
  }

  // Trạng thái thanh toán hiển thị ở cột xuất Excel / in.
  function orderStatusText(o: OwnerOrderRow): string {
    if (o.cancelled) return 'Đã hủy'
    if (o.paidVia === 'sepay') return 'Đã TT (SePay)'
    if (o.paid) return 'Đã thanh toán'
    return 'Chưa thanh toán'
  }

  // ─── Xuất Excel: toàn bộ đơn (gồm đơn đã hủy, đánh dấu riêng) + dòng tổng. ───
  function handleExportExcel() {
    const header: XlsxCell[] = [
      'STT', 'Họ tên', 'SĐT',
      ...invoice.items.map((it) => `${it.name} (${it.unit})`),
      'Tổng tiền (đ)', 'Thanh toán', 'Ghi chú',
    ]
    const body: XlsxCell[][] = invoice.orders.map((o, idx) => [
      idx + 1,
      o.fullName,
      o.phone ?? '',
      ...invoice.items.map((it) => quantityFor(o, it.id) ?? ''),
      orderTotal(o),
      orderStatusText(o),
      o.note ?? '',
    ])
    const footer: XlsxCell[] = [
      '', 'Tổng cộng', '',
      ...invoice.items.map((it) => perItemOrdered[it.id] ?? 0),
      grandTotal,
      `Đã TT ${paidCount}/${activeOrders.length}`,
      '',
    ]
    const rows = [header, ...body, footer]
    const date = new Date().toISOString().slice(0, 10)
    downloadXlsx(`${safeFileName(invoice.title)}-${date}.xlsx`, invoice.title, rows, {
      boldRows: [0, rows.length - 1],
      asTable: true,
      footerRows: 1,
    })
  }

  // ─── In đơn: dựng bảng HTML sạch rồi in qua iframe ẩn. ───
  //     Bỏ cột SĐT (gộp xuống dưới tên), cột "Đã TT" chỉ đánh dấu ✓ cho đơn đã trả
  //     (chưa trả để trống) và thu hẹp, nhường chỗ mở rộng cột Ghi chú.
  function handlePrint() {
    const headers = [
      { label: 'STT', className: 'ctr c-stt' },
      { label: 'Họ tên / SĐT' },
      ...invoice.items.map((it) => ({ label: escapeHtml(`${it.name} (${it.unit})`), className: 'ctr' })),
      { label: 'Tổng tiền', className: 'num' },
      { label: 'Đã TT', className: 'ctr c-pay' },
      { label: 'Ghi chú', className: 'c-note' },
    ]
    const bodyRows = invoice.orders.map((o, idx) => {
      const nameHtml =
        `<span class="${o.cancelled ? 'strike' : ''}">${escapeHtml(o.fullName)}</span>` +
        (o.cancelled ? ` <span class="muted">(đã hủy)</span>` : '') +
        (o.phone ? `<div class="sub">${escapeHtml(o.phone)}</div>` : '')
      return {
        className: o.cancelled ? 'muted' : undefined,
        cells: [
          { html: String(idx + 1), className: 'ctr c-stt' },
          { html: nameHtml },
          ...invoice.items.map((it) => {
            const q = quantityFor(o, it.id)
            return { html: q != null ? String(q) : '', className: 'ctr' }
          }),
          { html: `${formatThousands(orderTotal(o))} đ`, className: 'num' },
          // Đã thanh toán (tay HOẶC SePay) → ✓; chưa trả / đã hủy → để trống.
          { html: o.paid ? '✓' : '', className: 'ctr c-pay' },
          { html: escapeHtml(o.note ?? ''), className: 'c-note' },
        ],
      }
    })
    const footRows = [{
      cells: [
        { html: '', className: 'c-stt' },
        { html: 'Tổng cộng', className: 'num' },
        ...invoice.items.map((it) => ({ html: String(perItemOrdered[it.id] ?? 0), className: 'ctr' })),
        { html: `${formatThousands(grandTotal)} đ`, className: 'num' },
        { html: `${paidCount}/${activeOrders.length}`, className: 'ctr c-pay' },
        { html: '', className: 'c-note' },
      ],
    }]
    const meta = invoice.items
      .map((it) => `${escapeHtml(it.name)}: <strong>${formatThousands(it.unitPrice)} đ</strong>/${escapeHtml(it.unit)}`)
      .join(' &nbsp;·&nbsp; ')
    const body =
      `<h1>${escapeHtml(invoice.title)}</h1>` +
      `<p class="meta">${meta}</p>` +
      `<p class="printed-at">In lúc: ${escapeHtml(new Date().toLocaleString('vi-VN'))}</p>` +
      buildTableHtml(headers, bodyRows, footRows)
    printHtml(invoice.title, body)
  }

  function qrUrlFor(o: OwnerOrderRow): string | null {
    const amount = orderTotal(o)
    if (!bank || amount <= 0) return null
    return `https://img.vietqr.io/image/${encodeURIComponent(bank.bankCode)}-${encodeURIComponent(bank.accountNo)}-compact2.jpg`
      + `?amount=${amount}&addInfo=${encodeURIComponent('HD' + o.id)}&accountName=${encodeURIComponent(bank.accountName)}`
  }

  // ─── Poll trạng thái đơn: bắt thanh toán QR (webhook SePay) + tích tay từ thiết bị khác ───
  const refreshOrders = useCallback(async () => {
    try {
      const res = await fetch(`/api/hoangdung/invoices/${invoice.id}`, { method: 'GET' })
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data.orders)) {
        setInvoice((inv) => ({ ...inv, completed: data.completed ?? inv.completed, orders: data.orders as OwnerOrderRow[] }))
      }
    } catch { /* bỏ qua lỗi mạng tạm thời, lần poll sau thử lại */ }
  }, [invoice.id])

  const pollRef = useRef(refreshOrders)
  pollRef.current = refreshOrders
  // Còn đơn nào chưa thanh toán & chưa hủy thì còn khả năng nhận QR → tiếp tục poll.
  const hasPending = invoice.orders.some((o) => !o.cancelled && !o.paid)
  useEffect(() => {
    if (!hasPending) return
    const t = setInterval(() => pollRef.current(), 6000)
    return () => clearInterval(t)
  }, [hasPending])

  // ─── Đổi trạng thái thanh toán (tích tay). Chuyển SANG chưa thanh toán cần xác nhận. ───
  async function handleTogglePaid(order: OwnerOrderRow) {
    if (order.paidVia === 'sepay') return // đã trả qua SePay: không sửa tay
    const next = !order.paid
    if (!next && !window.confirm(`Chuyển đơn của "${order.fullName}" về CHƯA thanh toán?`)) return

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

  // Hủy / khôi phục đơn (soft-cancel): giữ bản ghi, đánh dấu "Đã hủy". Đơn đã hủy không tính
  // vào tổng tiền và không chặn khách đặt đơn mới — người đặt chỉ cần tạo đơn khác.
  async function handleToggleCancel(order: OwnerOrderRow) {
    const next = !order.cancelled
    if (!window.confirm(next
      ? `Hủy đơn của "${order.fullName}"? Đơn sẽ không tính vào tổng; người đặt có thể tạo đơn mới.`
      : `Khôi phục đơn của "${order.fullName}"?`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${invoice.publicSlug}/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancelled: next }),
      })
      if (res.ok) {
        setInvoice((inv) => ({
          ...inv,
          orders: inv.orders.map((o) => (o.id === order.id ? { ...o, cancelled: next } : o)),
        }))
      } else {
        const d = await res.json().catch(() => ({}))
        alert(d.error || 'Không đổi được trạng thái đơn')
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

  // ─── Chủ đặt đơn hộ khách: KHÔNG cần SĐT (đơn tính theo tài khoản admin). API bỏ qua giới
  //     hạn "1 đơn treo" & khóa "đã chốt" khi nhận diện chủ qua hd_session. ───
  async function handleCreate() {
    setCreateErr('')
    if (!cName.trim()) { setCreateErr('Vui lòng nhập họ tên'); return }
    const items = invoice.items
      .map((it) => ({ itemId: it.id, quantity: parseInt(cQty[it.id] ?? '', 10) || 0 }))
      .filter((it) => it.quantity > 0)
    if (items.length === 0) { setCreateErr('Nhập số lượng cho ít nhất 1 mặt hàng'); return }

    setCreateBusy(true)
    try {
      const res = await fetch(`/api/hoangdung/public/${invoice.publicSlug}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: cName.trim(), note: cNote.trim(), items }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setCreateErr(data.error || 'Không tạo được đơn'); return }
      const o = data.order
      setInvoice((inv) => ({
        ...inv,
        orders: [...inv.orders, {
          id: o.id, fullName: o.fullName, phone: o.phone ?? null, note: o.note ?? null,
          paid: !!o.paid, cancelled: false, paidVia: null, paidAmount: null, items: o.items,
        }],
      }))
      setCName(''); setCQty({}); setCNote(''); setShowCreate(false)
    } finally {
      setCreateBusy(false)
    }
  }

  // ─── Chia sẻ QR cho khách: Web Share API (mobile + nhiều trình duyệt PC), fallback copy. ───
  async function shareQR(o: OwnerOrderRow) {
    const url = qrUrlFor(o)
    if (!url || !bank) return
    const amount = orderTotal(o)
    const text =
      `Thanh toán đơn hàng — ${o.fullName}\n` +
      `Số tiền: ${formatThousands(amount)}đ\n` +
      `${bank.bankName} - ${bank.accountNo} - ${bank.accountName}\n` +
      `Nội dung chuyển khoản: HD${o.id}\n` +
      `Mã QR: ${url}`
    setShareMsg('')
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Thanh toán đơn hàng', text, url })
        return
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return // người dùng tự hủy hộp chia sẻ
        // các lỗi khác → rơi xuống fallback copy
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setShareMsg('Đã copy thông tin thanh toán — dán vào Zalo/Messenger gửi khách.')
    } catch {
      setShareMsg('Trình duyệt không hỗ trợ chia sẻ — hãy chụp màn hình mã QR gửi khách.')
    }
  }

  // ─── Cột "Thao tác" gộp: Sepayed (ẩn mọi nút) / Đã hủy+Khôi phục / QR+Thanh toán+Hủy ───
  const renderActions = (o: OwnerOrderRow) => {
    if (o.paidVia === 'sepay') {
      const amt = o.paidAmount ?? orderTotal(o)
      return (
        <span className="badge text-bg-success" title="Đã thanh toán qua SePay">
          ✓ Sepayed {formatThousands(amt)} đ
        </span>
      )
    }
    if (o.cancelled) {
      return (
        <div className="d-flex flex-wrap gap-1 justify-content-center align-items-center">
          <span className="badge text-bg-secondary">Đã hủy</span>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => handleToggleCancel(o)} disabled={busy}>
            Khôi phục
          </button>
        </div>
      )
    }
    return (
      <div className="d-flex flex-wrap gap-1 justify-content-center">
        {!o.paid && bank && orderTotal(o) > 0 && (
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => { setShareMsg(''); setQrFor(o) }} disabled={busy}>
            QR
          </button>
        )}
        <button
          type="button"
          className={`btn btn-sm ${o.paid ? 'btn-success' : 'btn-outline-success'}`}
          onClick={() => handleTogglePaid(o)}
          disabled={busy}
          title={o.paid ? 'Bấm để chuyển về chưa thanh toán' : 'Đánh dấu đã thanh toán'}
        >
          {o.paid ? '✓ Đã thanh toán' : 'Thanh toán'}
        </button>
        {/* Đơn đã thanh toán KHÔNG cho hủy — muốn hủy phải bỏ tích thanh toán trước. */}
        {!o.paid && (
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleToggleCancel(o)} disabled={busy}>
            Hủy
          </button>
        )}
      </div>
    )
  }

  const nonItemCols = 5 // STT, Họ Tên, Tổng tiền, Ghi chú, Thao tác

  return (
    <div className="container py-4" style={{ maxWidth: 1100 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <Link href={`/quan-ly-hoa-don/${alias}`} className="btn btn-sm btn-outline-secondary">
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

      {/* ─── Thanh công cụ: thêm đơn / xuất Excel / in ─── */}
      <div className="mb-3 d-flex flex-wrap gap-2 align-items-start">
        {!showCreate && (
          <button type="button" className="btn btn-outline-success btn-sm" onClick={() => { setShowCreate(true); setCreateErr('') }}>
            ➕ Thêm đơn cho khách
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={handleExportExcel}
          disabled={invoice.orders.length === 0}
          title="Tải danh sách đơn ra file Excel (.xlsx)"
        >
          ⬇ Xuất Excel
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={handlePrint}
          disabled={invoice.orders.length === 0}
          title="In danh sách đơn"
        >
          🖨 In đơn
        </button>
      </div>

      {/* ─── Chủ đặt đơn hộ khách ─── */}
      {showCreate && (
        <div className="mb-3">
          <div className="card">
            <div className="card-body">
              <h6 className="card-title mb-3">Đặt đơn hộ khách</h6>
              <div>
                <label className="form-label small" htmlFor="od-name">Họ tên <span className="text-danger">*</span></label>
                <input id="od-name" className="form-control" value={cName} maxLength={100}
                  onChange={(e) => setCName(e.target.value)} placeholder="Tên khách" />
              </div>
              <div className="row g-2 mt-1">
                {invoice.items.map((item) => (
                  <div className="col-6 col-md-3" key={item.id}>
                    <label className="form-label small" htmlFor={`od-qty-${item.id}`}>{item.name} ({item.unit})</label>
                    <input id={`od-qty-${item.id}`} type="number" inputMode="numeric" className="form-control" min={0} step={1}
                      placeholder="0" value={cQty[item.id] ?? ''}
                      onChange={(e) => setCQty((q) => ({ ...q, [item.id]: e.target.value }))} />
                  </div>
                ))}
              </div>
              <div className="mt-2">
                <label className="form-label small" htmlFor="od-note">Ghi chú</label>
                <input id="od-note" className="form-control" value={cNote} maxLength={300}
                  onChange={(e) => setCNote(e.target.value)} placeholder="VD: Giao trước 17h thứ 6" />
              </div>
              {createErr && <div className="alert alert-danger py-2 mt-2 mb-0">{createErr}</div>}
              <div className="d-flex gap-2 mt-3">
                <button type="button" className="btn btn-success" onClick={handleCreate} disabled={createBusy}>
                  {createBusy ? 'Đang lưu...' : 'Lưu đơn'}
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowCreate(false)} disabled={createBusy}>
                  Đóng
                </button>
              </div>
            </div>
          </div>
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
              <th style={{ width: 230 }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {invoice.orders.length === 0 && (
              <tr><td colSpan={invoice.items.length + nonItemCols} className="text-center text-muted py-3">Chưa có ai đặt hàng</td></tr>
            )}
            {invoice.orders.map((o, idx) => (
              <tr key={o.id} className={o.cancelled ? 'text-muted' : undefined}>
                <td className="text-center">{idx + 1}</td>
                <td>
                  <span className={o.cancelled ? 'text-decoration-line-through' : undefined}>{o.fullName}</span>
                  {o.cancelled && <span className="badge text-bg-secondary ms-2">Đã hủy</span>}
                  {o.phone && <div className="small text-muted">{o.phone}</div>}
                </td>
                {invoice.items.map((item) => (
                  <td key={item.id} className="text-center">{quantityFor(o, item.id) ?? ''}</td>
                ))}
                <td className="text-end fw-semibold">
                  <span className={o.cancelled ? 'text-decoration-line-through' : undefined}>
                    {formatThousands(orderTotal(o))} đ
                  </span>
                </td>
                <td>{o.note}</td>
                <td className="text-center">{renderActions(o)}</td>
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
              <td className="text-center">Đã TT {paidCount}/{activeOrders.length}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile: thẻ */}
      <div className="d-lg-none">
        {invoice.orders.length === 0 && <div className="text-center text-muted py-3">Chưa có ai đặt hàng</div>}
        {invoice.orders.map((o, idx) => (
          <div className={`card mb-2 shadow-sm${o.cancelled ? ' opacity-75' : ''}`} key={o.id}>
            <div className="card-body py-2 px-3">
              <div className="fw-semibold">
                <span className={o.cancelled ? 'text-decoration-line-through' : undefined}>{idx + 1}. {o.fullName}</span>
              </div>
              {o.phone && <div className="small text-muted">{o.phone}</div>}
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
              <div className="mt-2 d-flex justify-content-end">{renderActions(o)}</div>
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
                {' · '}Đã TT: <strong>{paidCount}/{activeOrders.length}</strong> đơn
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── Modal QR + chia sẻ ─── */}
      {qrFor && (() => {
        const live = invoice.orders.find((o) => o.id === qrFor.id) ?? qrFor
        const amount = orderTotal(live)
        const url = qrUrlFor(live)
        const sepaid = live.paidVia === 'sepay'
        return (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ background: 'rgba(0,0,0,.5)', zIndex: 1060 }}
            onClick={() => { setQrFor(null); setShareMsg('') }}
            role="dialog"
            aria-modal="true"
          >
            <div className="card shadow" style={{ maxWidth: 360, width: '100%' }} onClick={(e) => e.stopPropagation()}>
              <div className="card-body text-center">
                <h6 className="card-title mb-2">QR thanh toán — {live.fullName}</h6>
                {sepaid ? (
                  <div className="alert alert-success my-3 mb-2">✓ Đã thanh toán qua SePay {formatThousands(live.paidAmount ?? amount)} đ</div>
                ) : !url ? (
                  <div className="alert alert-warning my-3 mb-2">Chưa cấu hình tài khoản ngân hàng trong hồ sơ, hoặc đơn chưa có số tiền.</div>
                ) : (
                  <>
                    <div className="fw-bold text-danger mb-2">{formatThousands(amount)} đ</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Mã QR thanh toán" style={{ maxWidth: 240, width: '100%' }} />
                    <div className="small mt-2">{bank!.bankName} — {bank!.accountNo} — {bank!.accountName}</div>
                    <div className="small text-muted">Nội dung: <strong>HD{live.id}</strong></div>
                    <div className="small text-muted mt-1">Khách quét &amp; chuyển đúng nội dung → đơn tự chuyển "Sepayed".</div>
                  </>
                )}
                {shareMsg && <div className="small text-success mt-2">{shareMsg}</div>}
                <div className="d-flex gap-2 mt-3">
                  {url && !sepaid && (
                    <button type="button" className="btn btn-primary flex-grow-1" onClick={() => shareQR(live)}>
                      Chia sẻ cho khách
                    </button>
                  )}
                  <button type="button" className="btn btn-outline-secondary flex-grow-1" onClick={() => { setQrFor(null); setShareMsg('') }}>
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
