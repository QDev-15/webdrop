'use client'

import { useEffect, useState } from 'react'

export interface HoangDungInvoiceForm {
  id?: number
  title: string
  unitPrice: number
  unit: string
  totalQuantity: number
}

const EMPTY_FORM: HoangDungInvoiceForm = { title: '', unitPrice: 0, unit: '', totalQuantity: 1 }

function formatThousands(n: number): string {
  if (!Number.isFinite(n)) return ''
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function parseThousands(s: string): number {
  const digits = s.replace(/[^\d]/g, '')
  return digits ? parseInt(digits, 10) : 0
}

export default function InvoiceModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: HoangDungInvoiceForm | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<HoangDungInvoiceForm>(initial ?? EMPTY_FORM)
  const [priceText, setPriceText] = useState(formatThousands((initial ?? EMPTY_FORM).unitPrice))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const base = initial ?? EMPTY_FORM
    setForm(base)
    setPriceText(formatThousands(base.unitPrice))
    setError('')
  }, [initial])

  const isEdit = typeof form.id === 'number'
  const amount = form.unitPrice * form.totalQuantity

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!form.title.trim()) return setError('Vui lòng nhập tên hóa đơn')
    if (!form.unit.trim()) return setError('Vui lòng nhập đơn vị')
    if (form.unit.trim().length > 10) return setError('Đơn vị tối đa 10 ký tự')
    if (!Number.isInteger(form.totalQuantity) || form.totalQuantity < 1) return setError('Tổng số lượng phải từ 1 trở lên')

    setSaving(true)
    try {
      const url = isEdit ? `/api/hoangdung/invoices/${form.id}` : '/api/hoangdung/invoices'
      const method = isEdit ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim(),
          unitPrice: form.unitPrice,
          unit: form.unit.trim(),
          totalQuantity: form.totalQuantity,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Có lỗi xảy ra')
        return
      }
      onSaved()
    } catch {
      setError('Không kết nối được tới máy chủ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal d-block"
      style={{ background: 'rgba(0,0,0,.5)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title">{isEdit ? 'Sửa hóa đơn' : 'Tạo hóa đơn mới'}</h5>
              <button type="button" className="btn-close" onClick={onClose} aria-label="Đóng" />
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger py-2">{error}</div>}

              <div className="mb-3">
                <label className="form-label" htmlFor="hd-title">Tên hóa đơn</label>
                <input
                  id="hd-title"
                  className="form-control"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="VD: Bánh chưng Tết 2027"
                  required
                />
              </div>

              <div className="row">
                <div className="col-7 mb-3">
                  <label className="form-label" htmlFor="hd-price">Đơn giá</label>
                  <div className="input-group">
                    <input
                      id="hd-price"
                      className="form-control text-end"
                      inputMode="numeric"
                      value={priceText}
                      onChange={(e) => {
                        const n = parseThousands(e.target.value)
                        setPriceText(formatThousands(n))
                        setForm((f) => ({ ...f, unitPrice: n }))
                      }}
                      placeholder="0"
                      required
                    />
                    <span className="input-group-text">đ</span>
                  </div>
                </div>
                <div className="col-5 mb-3">
                  <label className="form-label" htmlFor="hd-unit">Đơn vị</label>
                  <input
                    id="hd-unit"
                    className="form-control"
                    value={form.unit}
                    maxLength={10}
                    onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                    placeholder="VD: cái"
                    required
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label" htmlFor="hd-qty">Tổng số lượng</label>
                <input
                  id="hd-qty"
                  type="number"
                  className="form-control"
                  min={1}
                  step={1}
                  value={form.totalQuantity}
                  onChange={(e) => setForm((f) => ({ ...f, totalQuantity: parseInt(e.target.value, 10) || 1 }))}
                  required
                />
              </div>

              <div className="mb-1">
                <label className="form-label">Thành tiền</label>
                <input
                  className="form-control fw-bold"
                  value={`${formatThousands(amount)} đ`}
                  disabled
                  readOnly
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Hủy</button>
              <button type="submit" className="btn btn-success" disabled={saving}>
                {saving ? 'Đang lưu...' : isEdit ? 'Cập nhật' : 'Tạo hóa đơn'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
