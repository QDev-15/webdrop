export interface HoangDungInvoiceInput {
  title: string
  unitPrice: number
  unit: string
  totalQuantity: number
}

export function validateHoangDungInvoiceInput(body: unknown): { ok: true; data: HoangDungInvoiceInput } | { ok: false; error: string } {
  const b = body as Record<string, unknown> | null
  const title = typeof b?.title === 'string' ? b.title.trim() : ''
  const unit = typeof b?.unit === 'string' ? b.unit.trim() : ''
  const unitPrice = Number(b?.unitPrice)
  const totalQuantity = Number(b?.totalQuantity)

  if (!title) return { ok: false, error: 'Tên hóa đơn không được để trống' }
  if (title.length > 200) return { ok: false, error: 'Tên hóa đơn quá dài (tối đa 200 ký tự)' }
  if (!unit) return { ok: false, error: 'Đơn vị không được để trống' }
  if (unit.length > 10) return { ok: false, error: 'Đơn vị tối đa 10 ký tự' }
  if (!Number.isInteger(unitPrice) || unitPrice < 0) return { ok: false, error: 'Đơn giá phải là số nguyên không âm' }
  if (!Number.isInteger(totalQuantity) || totalQuantity < 1) return { ok: false, error: 'Tổng số lượng phải là số nguyên từ 1 trở lên' }

  return { ok: true, data: { title, unitPrice, unit, totalQuantity } }
}

export interface HoangDungOrderInput {
  fullName: string
  quantity: number
  note: string | null
}

export function validateHoangDungOrderInput(body: unknown): { ok: true; data: HoangDungOrderInput } | { ok: false; error: string } {
  const b = body as Record<string, unknown> | null
  const fullName = typeof b?.fullName === 'string' ? b.fullName.trim() : ''
  const quantity = Number(b?.quantity)
  const note = typeof b?.note === 'string' ? b.note.trim() : ''

  if (!fullName) return { ok: false, error: 'Họ tên không được để trống' }
  if (fullName.length > 100) return { ok: false, error: 'Họ tên quá dài (tối đa 100 ký tự)' }
  if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, error: 'Số lượng phải là số nguyên từ 1 trở lên' }
  if (note.length > 300) return { ok: false, error: 'Ghi chú quá dài (tối đa 300 ký tự)' }

  return { ok: true, data: { fullName, quantity, note: note || null } }
}
