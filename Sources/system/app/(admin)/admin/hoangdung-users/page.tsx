'use client'
import AdminLayout from '@/components/admin/AdminLayout'
import { useState, useEffect, FormEvent } from 'react'

interface HoangDungUser {
  id: number
  username: string
  alias: string
  active: boolean
  createdAt: string
  invoiceCount: number
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '9px 12px', borderRadius: 8,
  border: '1px solid var(--border)', background: 'var(--bg)',
  fontSize: 13, fontFamily: 'var(--sans)', outline: 'none',
  color: 'var(--text)', boxSizing: 'border-box',
}

// Quản lý tài khoản "Quản lý hóa đơn" (HoangDungAdmin) — CHỈ tạo/khóa/mở khóa/đổi
// mật khẩu. KHÔNG xem được nội dung hóa đơn của họ (tách biệt khỏi session hd_session riêng).
export default function HoangDungUsersPage() {
  const [users, setUsers] = useState<HoangDungUser[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const [showModal, setShowModal] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [creating, setCreating] = useState(false)
  const [modalError, setModalError] = useState('')

  const [resetTarget, setResetTarget] = useState<HoangDungUser | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetting, setResetting] = useState(false)

  const [copiedId, setCopiedId] = useState<number | null>(null)
  function handleCopyLink(u: HoangDungUser) {
    const url = `${window.location.origin}/quan-ly-hoa-don/${u.alias}`
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(u.id)
      setTimeout(() => setCopiedId((cur) => (cur === u.id ? null : cur)), 1800)
    }).catch(() => {
      window.prompt('Copy link bên dưới:', url)
    })
  }

  function load() {
    setLoading(true)
    fetch('/api/admin/hoangdung-users').then(async (res) => {
      if (!res.ok) {
        setFetchError(res.status === 401 ? 'Bạn không có quyền xem trang này' : 'Lỗi tải danh sách tài khoản')
        setLoading(false)
        return
      }
      const data = await res.json()
      setUsers(data.users || [])
      setLoading(false)
    }).catch(() => {
      setFetchError('Lỗi kết nối server')
      setLoading(false)
    })
  }

  useEffect(load, [])

  function openModal() {
    setUsername(''); setPassword(''); setModalError('')
    setShowModal(true)
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setCreating(true); setModalError('')
    try {
      const res = await fetch('/api/admin/hoangdung-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) { setModalError(data.error || 'Lỗi tạo tài khoản'); return }
      setUsers((prev) => [...prev, data.user])
      setShowModal(false)
    } catch {
      setModalError('Lỗi kết nối server')
    } finally { setCreating(false) }
  }

  async function handleToggleActive(u: HoangDungUser) {
    if (busyId !== null) return
    const nextActive = !u.active
    if (!confirm(nextActive ? `Mở khóa tài khoản "${u.username}"?` : `Khóa tài khoản "${u.username}"? Họ sẽ không đăng nhập được nữa, nhưng dữ liệu hóa đơn vẫn giữ nguyên.`)) return
    setBusyId(u.id)
    try {
      const res = await fetch(`/api/admin/hoangdung-users/${u.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive }),
      })
      if (!res.ok) { const d = await res.json(); alert(d.error || 'Lỗi cập nhật'); return }
      setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, active: nextActive } : x))
    } catch { alert('Lỗi kết nối server') }
    finally { setBusyId(null) }
  }

  function openResetModal(u: HoangDungUser) {
    setResetTarget(u); setResetPassword(''); setResetError('')
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault()
    if (!resetTarget) return
    setResetting(true); setResetError('')
    try {
      const res = await fetch(`/api/admin/hoangdung-users/${resetTarget.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: resetPassword }),
      })
      const data = await res.json()
      if (!res.ok) { setResetError(data.error || 'Lỗi đổi mật khẩu'); return }
      setResetTarget(null)
    } catch {
      setResetError('Lỗi kết nối server')
    } finally { setResetting(false) }
  }

  return (
    <AdminLayout title="Tài khoản Quản lý hóa đơn">
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
          Tổng: <strong>{users.length}</strong> tài khoản — mỗi tài khoản chỉ quản lý hóa đơn của riêng họ, qua link riêng (cột &quot;Link quản lý&quot;)
        </div>
        <button onClick={openModal}
          style={{ marginLeft: 'auto', padding: '8px 18px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 500, fontFamily: 'var(--sans)', cursor: 'pointer' }}>
          + Tạo tài khoản mới
        </button>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 14 }}>Đang tải...</div>
        ) : fetchError ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--danger)', fontSize: 14 }}>{fetchError}</div>
        ) : users.length === 0 ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 14 }}>Chưa có tài khoản nào</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--bg)' }}>
                  {['Tài khoản', 'Link quản lý', 'Trạng thái', 'Số hóa đơn', 'Ngày tạo', ''].map((h) => (
                    <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.5px', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--warm2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--text-2)', flexShrink: 0 }}>
                          {u.username.charAt(0).toUpperCase()}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{u.username}</div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <code style={{ fontSize: 12 }}>/quan-ly-hoa-don/{u.alias}</code>
                        <button onClick={() => handleCopyLink(u)}
                          style={{ padding: '3px 9px', borderRadius: 6, border: '1px solid var(--border)', background: 'transparent', fontSize: 11, cursor: 'pointer', color: 'var(--text-2)', fontFamily: 'var(--sans)', whiteSpace: 'nowrap' }}>
                          {copiedId === u.id ? 'Đã copy!' : 'Copy link'}
                        </button>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 5, background: u.active ? 'var(--accent-light)' : '#fff5f5', color: u.active ? 'var(--accent)' : 'var(--danger)' }}>
                        {u.active ? 'Đang hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 13, color: 'var(--text-2)' }}>{u.invoiceCount}</td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: 'var(--text-3)' }}>
                      {new Date(u.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button onClick={() => openResetModal(u)}
                          style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'transparent', fontSize: 11, cursor: 'pointer', color: 'var(--text-2)', fontFamily: 'var(--sans)', whiteSpace: 'nowrap' }}>
                          Đổi mật khẩu
                        </button>
                        <button onClick={() => handleToggleActive(u)} disabled={busyId === u.id}
                          style={{ padding: '5px 10px', borderRadius: 6, border: u.active ? '1px solid #fecaca' : '1px solid var(--border)', background: u.active ? '#fff5f5' : 'var(--accent-light)', fontSize: 11, cursor: busyId === u.id ? 'not-allowed' : 'pointer', color: u.active ? 'var(--danger)' : 'var(--accent)', fontFamily: 'var(--sans)', whiteSpace: 'nowrap', opacity: busyId === u.id ? .5 : 1 }}>
                          {u.active ? 'Khóa' : 'Mở khóa'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create user modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false) }}>
          <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '28px 32px', width: 460, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Tạo tài khoản mới</div>
            <form onSubmit={handleCreate}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label htmlFor="hdu-username" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-2)', marginBottom: 5 }}>Tên đăng nhập *</label>
                  <input id="hdu-username" value={username} onChange={(e) => setUsername(e.target.value)} style={inputStyle} required maxLength={50} />
                </div>
                <div>
                  <label htmlFor="hdu-password" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-2)', marginBottom: 5 }}>Mật khẩu * (tối thiểu 6 ký tự)</label>
                  <input id="hdu-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} required autoComplete="new-password" />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
                  Hệ thống tự tạo link quản lý riêng (<code>/quan-ly-hoa-don/[alias]</code>) từ tên đăng nhập —
                  người này có thể tự đổi alias sau trong Hồ sơ. Mỗi tài khoản chỉ quản lý hóa đơn của riêng họ.
                </div>
                {modalError && <div style={{ fontSize: 13, color: 'var(--danger)' }}>✕ {modalError}</div>}
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowModal(false)}
                  style={{ padding: '9px 20px', borderRadius: 9, border: '1px solid var(--border)', background: 'transparent', fontSize: 13, cursor: 'pointer', fontFamily: 'var(--sans)', color: 'var(--text-2)' }}>
                  Hủy
                </button>
                <button type="submit" disabled={creating}
                  style={{ padding: '9px 24px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 500, fontFamily: 'var(--sans)', cursor: creating ? 'not-allowed' : 'pointer', opacity: creating ? .7 : 1 }}>
                  {creating ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset password modal */}
      {resetTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
          onClick={(e) => { if (e.target === e.currentTarget) setResetTarget(null) }}>
          <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '28px 32px', width: 420, maxWidth: '90vw' }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Đổi mật khẩu cho &quot;{resetTarget.username}&quot;</div>
            <form onSubmit={handleResetPassword}>
              <label htmlFor="hdu-reset-password" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-2)', marginBottom: 5 }}>Mật khẩu mới * (tối thiểu 6 ký tự)</label>
              <input id="hdu-reset-password" type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} style={inputStyle} required autoComplete="new-password" />
              {resetError && <div style={{ fontSize: 13, color: 'var(--danger)', marginTop: 10 }}>✕ {resetError}</div>}
              <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setResetTarget(null)}
                  style={{ padding: '9px 20px', borderRadius: 9, border: '1px solid var(--border)', background: 'transparent', fontSize: 13, cursor: 'pointer', fontFamily: 'var(--sans)', color: 'var(--text-2)' }}>
                  Hủy
                </button>
                <button type="submit" disabled={resetting}
                  style={{ padding: '9px 24px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 500, fontFamily: 'var(--sans)', cursor: resetting ? 'not-allowed' : 'pointer', opacity: resetting ? .7 : 1 }}>
                  {resetting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
