export const HOANGDUNG_MAX_PRICE = 1_000_000_000 // 1 tỷ đ — dưới xa giới hạn INTEGER Postgres (~2.14 tỷ)
export const HOANGDUNG_MAX_QUANTITY = 1_000_000
export const HOANGDUNG_MAX_ITEMS = 30

export interface HoangDungInvoiceItemInput {
  id?: number
  name: string
  unitPrice: number
  unit: string
  targetQuantity: number
}

export interface HoangDungInvoiceInput {
  title: string
  items: HoangDungInvoiceItemInput[]
}

function validateItem(raw: unknown, index: number): { ok: true; data: HoangDungInvoiceItemInput } | { ok: false; error: string } {
  const r = raw as Record<string, unknown> | null
  const label = `Mặt hàng #${index + 1}`
  const name = typeof r?.name === 'string' ? r.name.trim() : ''
  const unit = typeof r?.unit === 'string' ? r.unit.trim() : ''
  const unitPrice = Number(r?.unitPrice)
  const targetQuantity = Number(r?.targetQuantity)
  const id = typeof r?.id === 'number' && Number.isInteger(r.id) ? r.id : undefined

  if (!name) return { ok: false, error: `${label}: tên không được để trống` }
  if (name.length > 100) return { ok: false, error: `${label}: tên quá dài (tối đa 100 ký tự)` }
  if (!unit) return { ok: false, error: `${label}: đơn vị không được để trống` }
  if (unit.length > 10) return { ok: false, error: `${label}: đơn vị tối đa 10 ký tự` }
  if (!Number.isInteger(unitPrice) || unitPrice < 0 || unitPrice > HOANGDUNG_MAX_PRICE) {
    return { ok: false, error: `${label}: đơn giá không hợp lệ` }
  }
  if (!Number.isInteger(targetQuantity) || targetQuantity < 1 || targetQuantity > HOANGDUNG_MAX_QUANTITY) {
    return { ok: false, error: `${label}: tổng số lượng không hợp lệ` }
  }

  return { ok: true, data: { id, name, unitPrice, unit, targetQuantity } }
}

export function validateHoangDungInvoiceInput(body: unknown): { ok: true; data: HoangDungInvoiceInput } | { ok: false; error: string } {
  const b = body as Record<string, unknown> | null
  const title = typeof b?.title === 'string' ? b.title.trim() : ''
  const rawItems = b?.items

  if (!title) return { ok: false, error: 'Tên hóa đơn không được để trống' }
  if (title.length > 200) return { ok: false, error: 'Tên hóa đơn quá dài (tối đa 200 ký tự)' }
  if (!Array.isArray(rawItems) || rawItems.length === 0) return { ok: false, error: 'Cần ít nhất 1 mặt hàng' }
  if (rawItems.length > HOANGDUNG_MAX_ITEMS) return { ok: false, error: `Tối đa ${HOANGDUNG_MAX_ITEMS} mặt hàng mỗi hóa đơn` }

  const items: HoangDungInvoiceItemInput[] = []
  for (let i = 0; i < rawItems.length; i++) {
    const result = validateItem(rawItems[i], i)
    if (!result.ok) return result
    items.push(result.data)
  }

  return { ok: true, data: { title, items } }
}

export interface HoangDungOrderItemInput {
  itemId: number
  quantity: number
}

export interface HoangDungOrderInput {
  fullName: string
  note: string | null
  items: HoangDungOrderItemInput[]
}

export function validateHoangDungOrderInput(body: unknown): { ok: true; data: HoangDungOrderInput } | { ok: false; error: string } {
  const b = body as Record<string, unknown> | null
  const fullName = typeof b?.fullName === 'string' ? b.fullName.trim() : ''
  const note = typeof b?.note === 'string' ? b.note.trim() : ''
  const rawItems = b?.items

  if (!fullName) return { ok: false, error: 'Họ tên không được để trống' }
  if (fullName.length > 100) return { ok: false, error: 'Họ tên quá dài (tối đa 100 ký tự)' }
  if (note.length > 300) return { ok: false, error: 'Ghi chú quá dài (tối đa 300 ký tự)' }
  if (!Array.isArray(rawItems)) return { ok: false, error: 'Dữ liệu đặt hàng không hợp lệ' }
  if (rawItems.length > HOANGDUNG_MAX_ITEMS) return { ok: false, error: `Tối đa ${HOANGDUNG_MAX_ITEMS} mặt hàng mỗi đơn` }

  const items: HoangDungOrderItemInput[] = []
  const seenItemIds = new Set<number>()
  for (const raw of rawItems) {
    const r = raw as Record<string, unknown> | null
    const itemId = Number(r?.itemId)
    const quantity = Number(r?.quantity)
    if (!Number.isInteger(itemId)) return { ok: false, error: 'Dữ liệu đặt hàng không hợp lệ' }
    if (seenItemIds.has(itemId)) return { ok: false, error: 'Mỗi mặt hàng chỉ được xuất hiện 1 lần trong đơn' }
    seenItemIds.add(itemId)
    if (quantity === 0) continue // bỏ qua mặt hàng không đặt (0)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > HOANGDUNG_MAX_QUANTITY) {
      return { ok: false, error: 'Số lượng đặt hàng không hợp lệ' }
    }
    items.push({ itemId, quantity })
  }

  if (items.length === 0) return { ok: false, error: 'Vui lòng đặt ít nhất 1 mặt hàng với số lượng từ 1 trở lên' }

  return { ok: true, data: { fullName, note: note || null, items } }
}
