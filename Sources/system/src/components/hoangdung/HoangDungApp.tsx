'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import InvoiceModal, { HoangDungInvoiceForm } from './InvoiceModal'
import ProfilePanel from './ProfilePanel'
import { downloadXlsx, type XlsxCell } from '@/lib/hoangdungXlsx'
import { printHtml, buildTableHtml, escapeHtml } from '@/lib/hoangdungPrint'

interface InvoiceItemRow {
  id: number
  name: string
  unitPrice: number
  unit: string
  orderedQuantity: number
  amount: number
}

interface InvoiceRow {
  id: number
  publicSlug: string
  title: string
  completed: boolean
  items: InvoiceItemRow[]
  totalAmount: number
  paidAmount: number
  orderCount: number
  shareVersion: string
}

function formatThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function LoginForm() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/hoangdung/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Đăng nhập thất bại')
        return
      }
      // Chuyển sang URL riêng của tài khoản (/quan-ly-hoa-don/[alias]) thay vì refresh tại chỗ
      // — dù đang đứng ở /quan-ly-hoa-don chung hay nhầm alias của người khác.
      router.push(data.alias ? `/quan-ly-hoa-don/${data.alias}` : '/quan-ly-hoa-don')
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="d-flex align-items-center justify-content-center min-vh-100 bg-light">
      <div className="card shadow-sm" style={{ width: 360 }}>
        <div className="card-body p-4">
          <h1 className="h5 text-center mb-4">🧧 Đăng nhập quản lý hóa đơn</h1>
          <form onSubmit={handleSubmit}>
            {error && <div className="alert alert-danger py-2">{error}</div>}
            <div className="mb-3">
              <label className="form-label" htmlFor="login-username">Tên đăng nhập</label>
              <input
                id="login-username"
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="login-password">Mật khẩu</label>
              <input
                id="login-password"
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-success w-100" disabled={loading}>
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

function InvoiceList({ alias }: { alias: string }) {
  const router = useRouter()
  const [invoices, setInvoices] = useState<InvoiceRow[] | null>(null)
  const [modalInitial, setModalInitial] = useState<HoangDungInvoiceForm | null | undefined>(undefined)
  const [copiedId, setCopiedId] = useState<number | null>(null)

  async function loadInvoices() {
    const res = await fetch('/api/hoangdung/invoices')
    if (res.status === 401) {
      router.refresh()
      return
    }
    const data = await res.json()
    setInvoices(data.invoices || [])
  }

  useEffect(() => { loadInvoices() }, [])

  async function handleToggleComplete(inv: InvoiceRow) {
    const next = !inv.completed
    const msg = next
      ? `Đánh dấu "${inv.title}" là ĐÃ HOÀN THÀNH? Khách sẽ không thể đặt hoặc sửa đơn trong hóa đơn này nữa.`
      : `Mở lại "${inv.title}" để tiếp tục nhận đơn?`
    if (!window.confirm(msg)) return
    const res = await fetch(`/api/hoangdung/invoices/${inv.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: next }),
    })
    if (res.status === 401) { router.refresh(); return }
    if (res.ok) {
      setInvoices((list) => list?.map((i) => (i.id === inv.id ? { ...i, completed: next } : i)) ?? list)
    }
  }

  // ─── Xuất Excel: danh sách hóa đơn + dòng tổng cộng. ───
  function handleExportExcel() {
    if (!invoices || invoices.length === 0) return
    const header: XlsxCell[] = [
      'Tên hóa đơn', 'Mặt hàng', 'Tổng thành tiền (đ)', 'Đã thanh toán (đ)', 'Chênh lệch (đ)', 'Số đơn', 'Trạng thái',
    ]
    const body: XlsxCell[][] = invoices.map((inv) => [
      inv.title,
      inv.items.map((it) => `${it.name}: ${formatThousands(it.orderedQuantity)} ${it.unit} × ${formatThousands(it.unitPrice)}đ`).join('; '),
      inv.totalAmount ?? 0,
      inv.paidAmount ?? 0,
      (inv.paidAmount ?? 0) - (inv.totalAmount ?? 0),
      inv.orderCount,
      inv.completed ? 'Đã chốt' : 'Đang nhận đơn',
    ])
    const sum = (f: (i: InvoiceRow) => number) => invoices.reduce((s, i) => s + f(i), 0)
    const footer: XlsxCell[] = [
      'Tổng cộng', '',
      sum((i) => i.totalAmount ?? 0),
      sum((i) => i.paidAmount ?? 0),
      sum((i) => (i.paidAmount ?? 0) - (i.totalAmount ?? 0)),
      sum((i) => i.orderCount),
      '',
    ]
    const rows = [header, ...body, footer]
    const date = new Date().toISOString().slice(0, 10)
    downloadXlsx(`Danh-sach-hoa-don-${date}.xlsx`, 'Hóa đơn', rows, {
      boldRows: [0, rows.length - 1],
      asTable: true,
      footerRows: 1,
    })
  }

  // ─── In danh sách hóa đơn. ───
  function handlePrint() {
    if (!invoices || invoices.length === 0) return
    const sum = (f: (i: InvoiceRow) => number) => invoices.reduce((s, i) => s + f(i), 0)
    const headers = [
      { label: 'Tên hóa đơn' },
      { label: 'Mặt hàng (SL đã đặt × đơn giá)' },
      { label: 'Tổng thành tiền', className: 'num' },
      { label: 'Đã thanh toán', className: 'num' },
      { label: 'Số đơn', className: 'ctr' },
      { label: 'Trạng thái', className: 'ctr' },
    ]
    const bodyRows = invoices.map((inv) => ({
      cells: [
        { html: escapeHtml(inv.title) },
        {
          html: inv.items
            .map((it) => `${escapeHtml(it.name)}: <strong>${formatThousands(it.orderedQuantity)}</strong> ${escapeHtml(it.unit)} × ${formatThousands(it.unitPrice)} đ`)
            .join('<br>'),
        },
        { html: `${formatThousands(inv.totalAmount ?? 0)} đ`, className: 'num' },
        { html: `${formatThousands(inv.paidAmount ?? 0)} đ`, className: 'num' },
        { html: String(inv.orderCount), className: 'ctr' },
        { html: inv.completed ? 'Đã chốt' : 'Đang nhận đơn', className: 'ctr' },
      ],
    }))
    const footRows = [{
      cells: [
        { html: 'Tổng cộng' },
        { html: '' },
        { html: `${formatThousands(sum((i) => i.totalAmount ?? 0))} đ`, className: 'num' },
        { html: `${formatThousands(sum((i) => i.paidAmount ?? 0))} đ`, className: 'num' },
        { html: String(sum((i) => i.orderCount)), className: 'ctr' },
        { html: '' },
      ],
    }]
    const body =
      `<h1>Danh sách hóa đơn</h1>` +
      `<p class="printed-at">In lúc: ${escapeHtml(new Date().toLocaleString('vi-VN'))}</p>` +
      buildTableHtml(headers, bodyRows, footRows)
    printHtml('Danh sách hóa đơn', body)
  }

  function handleCopyLink(inv: InvoiceRow) {
    // ?v=<hash nội dung> để Zalo/Facebook tự quét lại preview khi tên/mặt hàng/giá/avatar đổi.
    const url = `${window.location.origin}/hoangdung/${inv.publicSlug}?v=${inv.shareVersion}`
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(inv.id)
      setTimeout(() => setCopiedId((cur) => (cur === inv.id ? null : cur)), 1800)
    }).catch(() => {
      window.prompt('Copy link bên dưới:', url)
    })
  }

  // ── Helper render dùng chung cho cả bảng (desktop) và thẻ (mobile) ──
  const renderItems = (inv: InvoiceRow) => inv.items.map((it) => (
    <div key={it.id} className="small">
      {it.name} — <strong>{formatThousands(it.orderedQuantity)}</strong> {it.unit} × {formatThousands(it.unitPrice)} đ
    </div>
  ))

  const renderStatus = (inv: InvoiceRow) => inv.completed
    ? <span className="badge text-bg-success">Đã chốt</span>
    : <span className="badge text-bg-secondary">Đang nhận đơn</span>

  const renderPaid = (inv: InvoiceRow) => {
    const paid = inv.paidAmount ?? 0
    const total = inv.totalAmount ?? 0
    const diff = paid - total
    let badge
    if (diff === 0 && total > 0) badge = <span className="badge text-bg-success">Đã đủ</span>
    else if (diff < 0) badge = <span className="badge text-bg-warning text-dark">Thiếu {formatThousands(-diff)} đ</span>
    else if (diff > 0) badge = <span className="badge text-bg-info text-dark">Thừa {formatThousands(diff)} đ</span>
    else badge = <span className="text-muted small">—</span>
    return <><div className="fw-semibold">{formatThousands(paid)} đ</div>{badge}</>
  }

  const renderActions = (inv: InvoiceRow) => (
    <div className="d-flex gap-2 justify-content-center flex-wrap">
      <button className="btn btn-sm btn-outline-secondary" onClick={() => handleCopyLink(inv)}>
        {copiedId === inv.id ? 'Đã copy!' : 'Copy link'}
      </button>
      <a
        className="btn btn-sm btn-outline-info"
        href={`/quan-ly-hoa-don/${alias}/don/${inv.publicSlug}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Chi tiết
      </a>
      <button
        className="btn btn-sm btn-outline-primary"
        onClick={() => setModalInitial({
          id: inv.id,
          title: inv.title,
          items: inv.items.map((it) => ({ id: it.id, name: it.name, unitPriceText: String(it.unitPrice), unit: it.unit })),
        })}
      >
        Sửa
      </button>
      <button
        className={`btn btn-sm ${inv.completed ? 'btn-outline-warning' : 'btn-success'}`}
        onClick={() => handleToggleComplete(inv)}
      >
        {inv.completed ? 'Mở lại' : 'Chốt đơn'}
      </button>
    </div>
  )

  return (
    <>
      <div className="d-flex flex-wrap justify-content-sm-end gap-2 mb-3">
        <button
          className="btn btn-outline-secondary"
          onClick={handleExportExcel}
          disabled={!invoices || invoices.length === 0}
          title="Tải danh sách hóa đơn ra file Excel (.xlsx)"
        >
          ⬇ Xuất Excel
        </button>
        <button
          className="btn btn-outline-secondary"
          onClick={handlePrint}
          disabled={!invoices || invoices.length === 0}
          title="In danh sách hóa đơn"
        >
          🖨 In
        </button>
        <button className="btn btn-success" onClick={() => setModalInitial(null)}>
          + Tạo hóa đơn mới
        </button>
      </div>

      {invoices === null && <div className="text-center text-muted py-4">Đang tải...</div>}
      {invoices !== null && invoices.length === 0 && <div className="text-center text-muted py-4">Chưa có hóa đơn nào</div>}

      {invoices !== null && invoices.length > 0 && (
        <>
          {/* Desktop/tablet lớn: bảng */}
          <div className="table-responsive d-none d-lg-block">
            <table className="table table-bordered align-middle bg-white">
              <thead className="table-light">
                <tr>
                  <th>Tên hóa đơn</th>
                  <th>Mặt hàng (SL đã đặt × đơn giá)</th>
                  <th className="text-end">Tổng thành tiền</th>
                  <th className="text-end">Đã thanh toán</th>
                  <th className="text-center">Số đơn</th>
                  <th className="text-center">Trạng thái</th>
                  <th className="text-center" style={{ width: 230 }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className={inv.completed ? 'table-success' : undefined}>
                    <td>{inv.title}</td>
                    <td>{renderItems(inv)}</td>
                    <td className="text-end fw-semibold">{formatThousands(inv.totalAmount ?? 0)} đ</td>
                    <td className="text-end">{renderPaid(inv)}</td>
                    <td className="text-center">{inv.orderCount}</td>
                    <td className="text-center">{renderStatus(inv)}</td>
                    <td>{renderActions(inv)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile/tablet nhỏ: thẻ */}
          <div className="d-lg-none">
            {invoices.map((inv) => (
              <div className="card mb-3 shadow-sm" key={inv.id}>
                <div className={`card-body ${inv.completed ? 'bg-success-subtle' : ''}`}>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <h6 className="mb-0 fw-semibold">{inv.title}</h6>
                    {renderStatus(inv)}
                  </div>
                  <div className="mb-2">{renderItems(inv)}</div>
                  <div className="row g-2 text-center small border-top pt-2 mb-1">
                    <div className="col-4">
                      <div className="text-muted">Tổng tiền</div>
                      <div className="fw-semibold">{formatThousands(inv.totalAmount ?? 0)} đ</div>
                    </div>
                    <div className="col-4">
                      <div className="text-muted">Đã thanh toán</div>
                      {renderPaid(inv)}
                    </div>
                    <div className="col-4">
                      <div className="text-muted">Số đơn</div>
                      <div className="fw-semibold">{inv.orderCount}</div>
                    </div>
                  </div>
                  <div className="mt-3">{renderActions(inv)}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {modalInitial !== undefined && (
        <InvoiceModal
          initial={modalInitial}
          onClose={() => setModalInitial(undefined)}
          onSaved={() => {
            setModalInitial(undefined)
            loadInvoices()
          }}
        />
      )}
    </>
  )
}

function LoggedIn({ alias }: { alias: string }) {
  const router = useRouter()
  const [tab, setTab] = useState<'invoices' | 'profile'>('invoices')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)

  const loadHeader = useCallback(async () => {
    const res = await fetch('/api/hoangdung/profile')
    if (!res.ok) return
    const data = await res.json()
    setAvatarUrl(data.profile.avatarUrl)
  }, [])

  useEffect(() => { loadHeader() }, [loadHeader])

  async function handleLogout() {
    await fetch('/api/hoangdung/logout', { method: 'POST' })
    router.refresh()
  }

  return (
    <div className="container py-4" style={{ maxWidth: 1200 }}>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h1 className="h4 mb-0">🧧 Quản lý hóa đơn</h1>
        <div className="d-flex align-items-center gap-2">
          {avatarUrl
            ? <img src={avatarUrl} alt="avatar" className="rounded-circle" style={{ width: 36, height: 36, objectFit: 'cover' }} />
            : <div className="rounded-circle bg-light d-flex align-items-center justify-content-center" style={{ width: 36, height: 36 }}>🧑</div>}
          <button className="btn btn-outline-secondary btn-sm" onClick={handleLogout}>Đăng xuất</button>
        </div>
      </div>

      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'invoices' ? 'active' : ''}`} onClick={() => setTab('invoices')}>
            Hóa đơn
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
            Hồ sơ
          </button>
        </li>
      </ul>

      {tab === 'invoices' ? <InvoiceList alias={alias} /> : <ProfilePanel onProfileChange={loadHeader} />}
    </div>
  )
}

export default function HoangDungApp({ isLoggedIn, alias }: { isLoggedIn: boolean; alias: string | null }) {
  if (!isLoggedIn || !alias) return <LoginForm />
  return <LoggedIn alias={alias} />
}
