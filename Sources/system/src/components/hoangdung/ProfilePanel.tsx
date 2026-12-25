'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { normalizeHoangDungAlias } from '@/lib/hoangdungValidation'

interface BankForm {
  bankName: string
  bankCode: string
  accountNo: string
  accountName: string
}

const EMPTY_BANK: BankForm = { bankName: '', bankCode: '', accountNo: '', accountName: '' }

export default function ProfilePanel({ onProfileChange }: { onProfileChange?: () => void }) {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [bank, setBank] = useState<BankForm>(EMPTY_BANK)
  const [loaded, setLoaded] = useState(false)

  // Alias / URL quản lý riêng (/quan-ly-hoa-don/[alias])
  const [alias, setAlias] = useState('')
  const [aliasInput, setAliasInput] = useState('')
  const [savingAlias, setSavingAlias] = useState(false)
  const [aliasMsg, setAliasMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Avatar
  const fileRef = useRef<HTMLInputElement>(null)
  const [avatarMsg, setAvatarMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [uploading, setUploading] = useState(false)

  // Mật khẩu
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [savingPw, setSavingPw] = useState(false)

  // Bank
  const [apiKey, setApiKey] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [bankMsg, setBankMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [savingBank, setSavingBank] = useState(false)

  // SePay API Key riêng (tùy chọn) — tự động xác nhận thanh toán vào ngân hàng của chính mình
  const [hasSepayApiKey, setHasSepayApiKey] = useState(false)
  const [sepayApiKeyInput, setSepayApiKeyInput] = useState('')
  const [savingApiKey, setSavingApiKey] = useState(false)
  const [apiKeyMsg, setApiKeyMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  async function loadProfile() {
    const res = await fetch('/api/hoangdung/profile')
    if (!res.ok) return
    const data = await res.json()
    setUsername(data.profile.username)
    setAlias(data.profile.alias)
    setAliasInput(data.profile.alias)
    setAvatarUrl(data.profile.avatarUrl)
    setBank(data.profile.bank ?? EMPTY_BANK)
    setHasSepayApiKey(!!data.profile.hasSepayApiKey)
    setLoaded(true)
  }

  useEffect(() => { loadProfile() }, [])

  async function handleAvatarUpload(e: React.FormEvent) {
    e.preventDefault()
    setAvatarMsg(null)
    const file = fileRef.current?.files?.[0]
    if (!file) return setAvatarMsg({ type: 'err', text: 'Vui lòng chọn ảnh' })

    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/hoangdung/profile/avatar', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) { setAvatarMsg({ type: 'err', text: data.error || 'Upload thất bại' }); return }
      setAvatarUrl(data.url)
      setAvatarMsg({ type: 'ok', text: 'Đã cập nhật ảnh đại diện' })
      if (fileRef.current) fileRef.current.value = ''
      onProfileChange?.()
    } catch {
      setAvatarMsg({ type: 'err', text: 'Không kết nối được tới máy chủ' })
    } finally {
      setUploading(false)
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwMsg(null)
    if (newPassword.length < 6) return setPwMsg({ type: 'err', text: 'Mật khẩu mới phải ít nhất 6 ký tự' })
    if (newPassword !== confirmPassword) return setPwMsg({ type: 'err', text: 'Xác nhận mật khẩu không khớp' })

    setSavingPw(true)
    try {
      const res = await fetch('/api/hoangdung/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (!res.ok) { setPwMsg({ type: 'err', text: data.error || 'Có lỗi xảy ra' }); return }
      setPwMsg({ type: 'ok', text: 'Đã đổi mật khẩu' })
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
    } catch {
      setPwMsg({ type: 'err', text: 'Không kết nối được tới máy chủ' })
    } finally {
      setSavingPw(false)
    }
  }

  const aliasPreview = normalizeHoangDungAlias(aliasInput)

  async function handleSaveAlias(e: React.FormEvent) {
    e.preventDefault()
    setAliasMsg(null)
    if (aliasPreview.length < 2) return setAliasMsg({ type: 'err', text: 'Alias cần ít nhất 2 ký tự chữ/số' })
    setSavingAlias(true)
    try {
      const res = await fetch('/api/hoangdung/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alias: aliasInput }),
      })
      const data = await res.json()
      if (!res.ok) { setAliasMsg({ type: 'err', text: data.error || 'Có lỗi xảy ra' }); return }
      setAliasMsg({ type: 'ok', text: 'Đã đổi URL quản lý — đang chuyển sang URL mới...' })
      router.push(`/quan-ly-hoa-don/${data.alias}`)
    } catch {
      setAliasMsg({ type: 'err', text: 'Không kết nối được tới máy chủ' })
    } finally {
      setSavingAlias(false)
    }
  }

  async function handleSyncSepay() {
    setBankMsg(null)
    if (!apiKey.trim()) return setBankMsg({ type: 'err', text: 'Nhập SePay API Access để đồng bộ' })
    setSyncing(true)
    try {
      const res = await fetch('/api/hoangdung/profile/sepay-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setBankMsg({ type: 'err', text: data.error || 'Đồng bộ thất bại' }); return }
      setBank(data.bank)
      setBankMsg({ type: 'ok', text: data.warning || 'Đã lấy thông tin ngân hàng — bấm "Lưu ngân hàng" để hoàn tất' })
    } catch {
      setBankMsg({ type: 'err', text: 'Không kết nối được tới máy chủ' })
    } finally {
      setSyncing(false)
    }
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault()
    setBankMsg(null)
    setSavingBank(true)
    try {
      const res = await fetch('/api/hoangdung/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bank }),
      })
      const data = await res.json()
      if (!res.ok) { setBankMsg({ type: 'err', text: data.error || 'Có lỗi xảy ra' }); return }
      setBankMsg({ type: 'ok', text: 'Đã lưu thông tin ngân hàng' })
    } catch {
      setBankMsg({ type: 'err', text: 'Không kết nối được tới máy chủ' })
    } finally {
      setSavingBank(false)
    }
  }

  function clearBank() {
    setBank(EMPTY_BANK)
    setBankMsg({ type: 'ok', text: 'Đã xóa trên form — bấm "Lưu ngân hàng" để xác nhận xóa' })
  }

  async function saveSepayApiKey(value: string) {
    setApiKeyMsg(null)
    setSavingApiKey(true)
    try {
      const res = await fetch('/api/hoangdung/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sepayApiKey: value }),
      })
      const data = await res.json()
      if (!res.ok) { setApiKeyMsg({ type: 'err', text: data.error || 'Có lỗi xảy ra' }); return }
      setHasSepayApiKey(!!value.trim())
      setSepayApiKeyInput('')
      setApiKeyMsg({ type: 'ok', text: value.trim() ? 'Đã lưu API Key riêng' : 'Đã xóa API Key riêng' })
    } catch {
      setApiKeyMsg({ type: 'err', text: 'Không kết nối được tới máy chủ' })
    } finally {
      setSavingApiKey(false)
    }
  }

  function handleSaveApiKey(e: React.FormEvent) {
    e.preventDefault()
    if (!sepayApiKeyInput.trim()) return setApiKeyMsg({ type: 'err', text: 'Nhập API Key trước khi lưu' })
    saveSepayApiKey(sepayApiKeyInput)
  }

  function updateBank(patch: Partial<BankForm>) {
    setBank((b) => ({ ...b, ...patch }))
  }

  const qrUrl = bank.bankCode && bank.accountNo
    ? `https://img.vietqr.io/image/${encodeURIComponent(bank.bankCode)}-${encodeURIComponent(bank.accountNo)}-compact2.jpg?accountName=${encodeURIComponent(bank.accountName)}`
    : null

  if (!loaded) return <div className="text-center text-muted py-5">Đang tải hồ sơ...</div>

  return (
    <div className="row g-4">
      {/* Avatar */}
      <div className="col-lg-4">
        <div className="card h-100">
          <div className="card-body text-center">
            <h6 className="card-title mb-3 text-start">Ảnh đại diện</h6>
            <div className="mb-3">
              {avatarUrl
                ? <img src={avatarUrl} alt="avatar" className="rounded-circle" style={{ width: 120, height: 120, objectFit: 'cover' }} />
                : <div className="rounded-circle bg-light d-flex align-items-center justify-content-center mx-auto" style={{ width: 120, height: 120, fontSize: 40 }}>🧑</div>}
            </div>
            <div className="text-muted small mb-3">@{username}</div>
            <form onSubmit={handleAvatarUpload}>
              {avatarMsg && <div className={`alert py-2 ${avatarMsg.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>{avatarMsg.text}</div>}
              <input ref={fileRef} type="file" accept="image/*" className="form-control form-control-sm mb-2" />
              <button type="submit" className="btn btn-success btn-sm w-100" disabled={uploading}>
                {uploading ? 'Đang tải lên...' : 'Cập nhật ảnh'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Đổi mật khẩu */}
      <div className="col-lg-8">
        <div className="card mb-4">
          <div className="card-body">
            <h6 className="card-title mb-3">Đổi mật khẩu</h6>
            <form onSubmit={handleChangePassword}>
              {pwMsg && <div className={`alert py-2 ${pwMsg.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>{pwMsg.text}</div>}
              <div className="mb-2">
                <label className="form-label" htmlFor="pw-current">Mật khẩu hiện tại</label>
                <input id="pw-current" type="password" className="form-control" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </div>
              <div className="row g-2">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="pw-new">Mật khẩu mới</label>
                  <input id="pw-new" type="password" className="form-control" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="pw-confirm">Xác nhận mật khẩu mới</label>
                  <input id="pw-confirm" type="password" className="form-control" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-success btn-sm mt-3" disabled={savingPw}>
                {savingPw ? 'Đang lưu...' : 'Đổi mật khẩu'}
              </button>
            </form>
          </div>
        </div>

        {/* Alias / URL quản lý riêng */}
        <div className="card mb-4">
          <div className="card-body">
            <h6 className="card-title mb-1">URL quản lý riêng</h6>
            <p className="text-muted small mb-3">
              Đây là đường dẫn bạn dùng để đăng nhập quản lý hóa đơn của riêng mình. Đặt tên dễ nhớ
              (VD tên bạn hoặc tên lớp/cửa hàng) — đổi được bất cứ lúc nào, hệ thống sẽ tự chuyển
              sang URL mới ngay sau khi lưu.
            </p>
            {aliasMsg && <div className={`alert py-2 ${aliasMsg.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>{aliasMsg.text}</div>}
            <div className="mb-2 small text-muted">
              URL hiện tại: <code>/quan-ly-hoa-don/{alias}</code>
            </div>
            <form onSubmit={handleSaveAlias}>
              <label className="form-label" htmlFor="alias-input">Alias / tên hiển thị trong URL</label>
              <input
                id="alias-input"
                className="form-control"
                value={aliasInput}
                onChange={(e) => setAliasInput(e.target.value)}
                maxLength={100}
                placeholder="VD: Cô Lan Tiểu học Xuân Đỉnh"
              />
              <div className="form-text">
                URL sẽ là: <code>/quan-ly-hoa-don/{aliasPreview || '…'}</code>
              </div>
              <button type="submit" className="btn btn-success btn-sm mt-2" disabled={savingAlias || aliasPreview === alias}>
                {savingAlias ? 'Đang lưu...' : 'Lưu URL mới'}
              </button>
            </form>
          </div>
        </div>

        {/* Ngân hàng (SePay) */}
        <div className="card">
          <div className="card-body">
            <h6 className="card-title mb-1">Thông tin ngân hàng (SePay)</h6>
            <p className="text-muted small mb-3">Nhập SePay API Access để lấy nhanh, hoặc điền tay. Mã QR VietQR sẽ tạo từ thông tin này.</p>
            {bankMsg && <div className={`alert py-2 ${bankMsg.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>{bankMsg.text}</div>}

            <div className="input-group input-group-sm mb-3">
              <input
                type="text"
                className="form-control"
                placeholder="SePay API Access token (không bắt buộc)"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <button type="button" className="btn btn-outline-primary" onClick={handleSyncSepay} disabled={syncing}>
                {syncing ? 'Đang đồng bộ...' : 'Đồng bộ từ SePay'}
              </button>
            </div>

            <form onSubmit={handleSaveBank}>
              <div className="row g-2">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="bank-code">Mã ngân hàng (BIN/code)</label>
                  <input id="bank-code" className="form-control" value={bank.bankCode} maxLength={50} onChange={(e) => updateBank({ bankCode: e.target.value })} placeholder="VD: VCB, 970436" />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="bank-name">Tên ngân hàng</label>
                  <input id="bank-name" className="form-control" value={bank.bankName} maxLength={100} onChange={(e) => updateBank({ bankName: e.target.value })} placeholder="VD: Vietcombank" />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="bank-no">Số tài khoản</label>
                  <input id="bank-no" className="form-control" value={bank.accountNo} maxLength={30} inputMode="numeric" onChange={(e) => updateBank({ accountNo: e.target.value.replace(/[^\d]/g, '') })} placeholder="Chỉ gồm chữ số" />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="bank-holder">Tên chủ tài khoản</label>
                  <input id="bank-holder" className="form-control" value={bank.accountName} maxLength={100} onChange={(e) => updateBank({ accountName: e.target.value })} placeholder="VD: NGUYEN VAN A" />
                </div>
              </div>
              <div className="d-flex gap-2 mt-3">
                <button type="submit" className="btn btn-success btn-sm" disabled={savingBank}>
                  {savingBank ? 'Đang lưu...' : 'Lưu ngân hàng'}
                </button>
                <button type="button" className="btn btn-outline-danger btn-sm" onClick={clearBank}>Xóa thông tin</button>
              </div>
            </form>

            {qrUrl && (
              <div className="text-center mt-3">
                <div className="text-muted small mb-1">Xem trước mã QR</div>
                <img src={qrUrl} alt="VietQR" style={{ maxWidth: 200, border: '1px solid #eee', borderRadius: 8 }} />
              </div>
            )}
          </div>
        </div>

        {/* API Key SePay riêng (tùy chọn) */}
        <div className="card mt-4">
          <div className="card-body">
            <h6 className="card-title mb-1">Tự động xác nhận thanh toán riêng (tùy chọn)</h6>
            <p className="text-muted small mb-3">
              Mặc định mọi người dùng chung ngân hàng hệ thống — tự động xác nhận thanh toán ngay.
              Nếu bạn muốn khách chuyển thẳng vào ngân hàng CỦA RIÊNG bạn (đã điền ở trên) và vẫn
              được tự động xác nhận, hãy tự đăng ký 1 tài khoản tại <strong>sepay.vn</strong>, liên kết
              đúng ngân hàng đó, cấu hình Webhook URL trỏ về hệ thống này, rồi dán API Key SePay họ
              cấp cho bạn vào đây. Không điền thì vẫn dùng chung ngân hàng hệ thống bình thường.
            </p>
            {apiKeyMsg && <div className={`alert py-2 ${apiKeyMsg.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>{apiKeyMsg.text}</div>}
            <div className="mb-2">
              <span className={`badge ${hasSepayApiKey ? 'text-bg-success' : 'text-bg-secondary'}`}>
                {hasSepayApiKey ? 'Đã cấu hình ✓' : 'Chưa cấu hình'}
              </span>
            </div>
            <form onSubmit={handleSaveApiKey}>
              <label className="form-label" htmlFor="sepay-api-key">API Key SePay riêng của bạn</label>
              <div className="input-group input-group-sm">
                <input
                  id="sepay-api-key"
                  type="password"
                  className="form-control"
                  placeholder={hasSepayApiKey ? 'Đã lưu — nhập key mới để thay thế' : 'Dán API Key từ sepay.vn'}
                  value={sepayApiKeyInput}
                  onChange={(e) => setSepayApiKeyInput(e.target.value)}
                  maxLength={200}
                  autoComplete="off"
                />
                <button type="submit" className="btn btn-success" disabled={savingApiKey}>
                  {savingApiKey ? 'Đang lưu...' : 'Lưu'}
                </button>
                {hasSepayApiKey && (
                  <button type="button" className="btn btn-outline-danger" disabled={savingApiKey} onClick={() => saveSepayApiKey('')}>
                    Xóa
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
