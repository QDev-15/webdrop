'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import InvoiceModal, { HoangDungInvoiceForm } from './InvoiceModal'

interface InvoiceItemRow {
  id: number
  name: string
  unitPrice: number
  unit: string
  targetQuantity: number
  amount: number
}

interface InvoiceRow {
  id: number
  publicSlug: string
  title: string
  items: InvoiceItemRow[]
  totalAmount: number
  orderCount: number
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
      router.refresh()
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

function Dashboard() {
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

  async function handleLogout() {
    await fetch('/api/hoangdung/logout', { method: 'POST' })
    router.refresh()
  }

  function handleCopyLink(inv: InvoiceRow) {
    const url = `${window.location.origin}/hoangdung/${inv.publicSlug}`
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(inv.id)
      setTimeout(() => setCopiedId((cur) => (cur === inv.id ? null : cur)), 1800)
    }).catch(() => {
      window.prompt('Copy link bên dưới:', url)
    })
  }

  return (
    <div className="container py-4" style={{ maxWidth: 1200 }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h4 mb-0">🧧 Quản lý hóa đơn — Hoàng Dũng</h1>
        <button className="btn btn-outline-secondary btn-sm" onClick={handleLogout}>Đăng xuất</button>
      </div>

      <div className="d-flex justify-content-end mb-3">
        <button className="btn btn-success" onClick={() => setModalInitial(null)}>
          + Tạo hóa đơn mới
        </button>
      </div>

      <div className="table-responsive">
        <table className="table table-bordered align-middle bg-white">
          <thead className="table-light">
            <tr>
              <th>Tên hóa đơn</th>
              <th>Mặt hàng</th>
              <th className="text-end">Tổng thành tiền</th>
              <th className="text-end">Đã đặt</th>
              <th style={{ width: 200 }}></th>
            </tr>
          </thead>
          <tbody>
            {invoices === null && (
              <tr><td colSpan={5} className="text-center text-muted py-4">Đang tải...</td></tr>
            )}
            {invoices !== null && invoices.length === 0 && (
              <tr><td colSpan={5} className="text-center text-muted py-4">Chưa có hóa đơn nào</td></tr>
            )}
            {invoices?.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.title}</td>
                <td>
                  {inv.items.map((it) => (
                    <div key={it.id} className="small">
                      {it.name} — {formatThousands(it.unitPrice)} đ/{it.unit} × {it.targetQuantity}
                    </div>
                  ))}
                </td>
                <td className="text-end fw-semibold">{formatThousands(inv.totalAmount)} đ</td>
                <td className="text-end">{inv.orderCount}</td>
                <td>
                  <div className="d-flex gap-2 justify-content-end">
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => handleCopyLink(inv)}
                    >
                      {copiedId === inv.id ? 'Đã copy!' : 'Copy link'}
                    </button>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => setModalInitial({
                        id: inv.id,
                        title: inv.title,
                        items: inv.items.map((it) => ({
                          id: it.id,
                          name: it.name,
                          unitPriceText: String(it.unitPrice),
                          unit: it.unit,
                          targetQuantityText: String(it.targetQuantity),
                        })),
                      })}
                    >
                      Sửa
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
    </div>
  )
}

export default function HoangDungApp({ isLoggedIn }: { isLoggedIn: boolean }) {
  if (!isLoggedIn) return <LoginForm />
  return <Dashboard />
}
