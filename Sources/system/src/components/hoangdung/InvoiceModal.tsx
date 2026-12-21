'use client'

import { useEffect, useRef, useState } from 'react'
import { HOANGDUNG_MAX_PRICE } from '@/lib/hoangdungValidation'

export interface HoangDungInvoiceItemForm {
  id?: number
  name: string
  unitPriceText: string
  unit: string
  targetQuantityText: string
}

export interface HoangDungInvoiceForm {
  id?: number
  title: string
  items: HoangDungInvoiceItemForm[]
}

const EMPTY_ITEM: HoangDungInvoiceItemForm = { name: '', unitPriceText: '', unit: '', targetQuantityText: '1' }
const EMPTY_FORM: HoangDungInvoiceForm = { title: '', items: [{ ...EMPTY_ITEM }] }

function formatThousands(n: number): string {
  if (!Number.isFinite(n)) return ''
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function parseThousands(s: string): number {
  const digits = s.replace(/[^\d]/g, '')
  return digits ? parseInt(digits, 10) : 0
}

function itemAmount(item: HoangDungInvoiceItemForm): number {
  return parseThousands(item.unitPriceText) * (parseInt(item.targetQuantityText, 10) || 0)
}

function displayPrice(digitsOnly: string): string {
  return digitsOnly === '' ? '' : formatThousands(parseThousands(digitsOnly))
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
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const priceRefs = useRef<Record<number, HTMLInputElement | null>>({})

  useEffect(() => {
    setForm(initial ?? EMPTY_FORM)
    setError('')
  }, [initial])

  const isEdit = typeof form.id === 'number'
  const totalAmount = form.items.reduce((sum, it) => sum + itemAmount(it), 0)

  function updateItem(index: number, patch: Partial<HoangDungInvoiceItemForm>) {
    setForm((f) => ({
      ...f,
      items: f.items.map((it, i) => (i === index ? { ...it, ...patch } : it)),
    }))
  }

  function handlePriceChange(index: number, e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const raw = input.value
    const cursor = input.selectionStart ?? raw.length
    const digitsBeforeCursor = raw.slice(0, cursor).replace(/[^\d]/g, '').length
    const digitsOnly = raw.replace(/[^\d]/g, '').slice(0, 10)
    updateItem(index, { unitPriceText: digitsOnly })

    requestAnimationFrame(() => {
      const el = priceRefs.current[index]
      if (!el) return
      const formatted = displayPrice(digitsOnly)
      let seen = 0
      let pos = 0
      while (pos < formatted.length && seen < digitsBeforeCursor) {
        if (formatted[pos] !== '.') seen++
        pos++
      }
      el.setSelectionRange(pos, pos)
    })
  }

  function addItem() {
    setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }))
  }

  function removeItem(index: number) {
    const item = form.items[index]
    if (typeof item.id === 'number') {
      const confirmed = window.confirm(
        `Xóa mặt hàng "${item.name || 'này'}"? Toàn bộ số lượng đã đặt của mặt hàng này trong các đơn đặt hàng hiện có sẽ bị xóa theo khi lưu.`
      )
      if (!confirmed) return
    }
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!form.title.trim()) return setError('Vui lòng nhập tên hóa đơn')
    if (form.items.length === 0) return setError('Cần ít nhất 1 mặt hàng')

    const items = []
    for (let i = 0; i < form.items.length; i++) {
      const it = form.items[i]
      if (!it.name.trim()) return setError(`Mặt hàng #${i + 1}: vui lòng nhập tên`)
      if (!it.unit.trim()) return setError(`Mặt hàng #${i + 1}: vui lòng nhập đơn vị`)
      if (it.unit.trim().length > 10) return setError(`Mặt hàng #${i + 1}: đơn vị tối đa 10 ký tự`)
      const unitPrice = parseThousands(it.unitPriceText)
      if (unitPrice > HOANGDUNG_MAX_PRICE) {
        return setError(`Mặt hàng #${i + 1}: đơn giá vượt quá giới hạn cho phép (tối đa ${formatThousands(HOANGDUNG_MAX_PRICE)} đ)`)
      }
      const targetQuantity = parseInt(it.targetQuantityText, 10)
      if (!Number.isInteger(targetQuantity) || targetQuantity < 1) {
        return setError(`Mặt hàng #${i + 1}: tổng số lượng phải từ 1 trở lên`)
      }
      items.push({
        id: it.id,
        name: it.name.trim(),
        unit: it.unit.trim(),
        unitPrice,
        targetQuantity,
      })
    }

    setSaving(true)
    try {
      const url = isEdit ? `/api/hoangdung/invoices/${form.id}` : '/api/hoangdung/invoices'
      const method = isEdit ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: form.title.trim(), items }),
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
      <div className="modal-dialog modal-dialog-centered modal-lg">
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
                  maxLength={200}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="VD: Bánh chưng Tết 2027"
                  required
                />
              </div>

              <label className="form-label">Mặt hàng</label>
              {form.items.map((item, index) => (
                <div className="row g-2 align-items-end mb-2 border rounded p-2 mx-0" key={index}>
                  <div className="col-md-4">
                    <label className="form-label small text-muted" htmlFor={`item-name-${index}`}>Tên mặt hàng</label>
                    <input
                      id={`item-name-${index}`}
                      className="form-control"
                      value={item.name}
                      maxLength={100}
                      onChange={(e) => updateItem(index, { name: e.target.value })}
                      placeholder="VD: Bánh vuông"
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small text-muted" htmlFor={`item-price-${index}`}>Đơn giá</label>
                    <div className="input-group">
                      <input
                        id={`item-price-${index}`}
                        ref={(el) => { priceRefs.current[index] = el }}
                        className="form-control text-end"
                        inputMode="numeric"
                        value={displayPrice(item.unitPriceText)}
                        onChange={(e) => handlePriceChange(index, e)}
                        placeholder="0"
                        required
                      />
                      <span className="input-group-text">đ</span>
                    </div>
                  </div>
                  <div className="col-md-2">
                    <label className="form-label small text-muted" htmlFor={`item-unit-${index}`}>Đơn vị</label>
                    <input
                      id={`item-unit-${index}`}
                      className="form-control"
                      value={item.unit}
                      maxLength={10}
                      onChange={(e) => updateItem(index, { unit: e.target.value })}
                      placeholder="VD: cái"
                      required
                    />
                  </div>
                  <div className="col-md-2">
                    <label className="form-label small text-muted" htmlFor={`item-qty-${index}`}>Tổng số lượng</label>
                    <input
                      id={`item-qty-${index}`}
                      type="number"
                      className="form-control"
                      min={1}
                      step={1}
                      value={item.targetQuantityText}
                      onChange={(e) => updateItem(index, { targetQuantityText: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-1 d-flex justify-content-center">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      title="Xóa mặt hàng"
                      onClick={() => removeItem(index)}
                      disabled={form.items.length === 1}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="col-12 text-end text-muted small">
                    Thành tiền: {formatThousands(itemAmount(item))} đ
                  </div>
                </div>
              ))}

              <button type="button" className="btn btn-sm btn-outline-success mb-3" onClick={addItem}>
                + Thêm mặt hàng
              </button>

              <div className="mb-1">
                <label className="form-label">Tổng thành tiền</label>
                <input
                  className="form-control fw-bold"
                  value={`${formatThousands(totalAmount)} đ`}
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
