import { slugify } from './slugify'

export const HOANGDUNG_MAX_PRICE = 1_000_000_000 // 1 tỷ đ — dưới xa giới hạn INTEGER Postgres (~2.14 tỷ)
export const HOANGDUNG_MAX_QUANTITY = 1_000_000
export const HOANGDUNG_MAX_ITEMS = 30

export interface HoangDungInvoiceItemInput {
  id?: number
  name: string
  unitPrice: number
  unit: string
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
  const id = typeof r?.id === 'number' && Number.isInteger(r.id) ? r.id : undefined

  if (!name) return { ok: false, error: `${label}: tên không được để trống` }
  if (name.length > 100) return { ok: false, error: `${label}: tên quá dài (tối đa 100 ký tự)` }
  if (!unit) return { ok: false, error: `${label}: đơn vị không được để trống` }
  if (unit.length > 10) return { ok: false, error: `${label}: đơn vị tối đa 10 ký tự` }
  if (!Number.isInteger(unitPrice) || unitPrice < 0 || unitPrice > HOANGDUNG_MAX_PRICE) {
    return { ok: false, error: `${label}: đơn giá không hợp lệ` }
  }

  return { ok: true, data: { id, name, unitPrice, unit } }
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

export interface HoangDungBankInput {
  bankName: string
  bankCode: string
  accountNo: string
  accountName: string
}

// Validate thông tin ngân hàng (4 field SePay). Cho phép rỗng toàn bộ (xóa bank) —
// nhưng nếu đã nhập thì cả 4 field phải có (tránh bank thiếu dữ liệu sinh QR sai).
export function validateHoangDungBankInput(
  raw: unknown
): { ok: true; data: HoangDungBankInput | null } | { ok: false; error: string } {
  const r = raw as Record<string, unknown> | null
  const bankName = typeof r?.bankName === 'string' ? r.bankName.trim() : ''
  const bankCode = typeof r?.bankCode === 'string' ? r.bankCode.trim() : ''
  const accountNo = typeof r?.accountNo === 'string' ? r.accountNo.trim() : ''
  const accountName = typeof r?.accountName === 'string' ? r.accountName.trim() : ''

  const all = [bankName, bankCode, accountNo, accountName]
  if (all.every((v) => v === '')) return { ok: true, data: null }
  if (all.some((v) => v === '')) {
    return { ok: false, error: 'Cần đủ cả 4 thông tin ngân hàng (hoặc để trống hết để xóa)' }
  }
  if (bankName.length > 100 || bankCode.length > 50 || accountName.length > 100) {
    return { ok: false, error: 'Thông tin ngân hàng quá dài' }
  }
  if (!/^\d{4,30}$/.test(accountNo)) {
    return { ok: false, error: 'Số tài khoản chỉ gồm 4–30 chữ số' }
  }
  return { ok: true, data: { bankName, bankCode, accountNo, accountName } }
}

// Bỏ dấu tiếng Việt trước khi slugify — riêng cho alias vì input thường là tên người/tên
// trường có dấu (VD "Cô Lan Tiểu học Xuân Đỉnh"). KHÔNG sửa slugify() dùng chung (templates/
// posts/CV...) để tránh đổi hành vi slug ở những nơi khác ngoài phạm vi tính năng này.
function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
}

// Alias URL riêng của tenant (route /quan-ly-hoa-don/[alias]) — tự đặt/đổi trong Hồ sơ.
// Chuẩn hóa qua slugify() dùng chung toàn hệ thống (lowercase-kebab) sau khi bỏ dấu —
// tránh 2 alias chỉ lệch case/ký tự đặc biệt. Trả '' nếu input không tạo ra được alias
// hợp lệ (rỗng, quá ngắn, hoặc toàn ký tự đặc biệt).
export function normalizeHoangDungAlias(raw: string): string {
  const s = slugify(stripVietnameseDiacritics(raw.slice(0, 100))).slice(0, 50)
  return s.length >= 2 ? s : ''
}

export interface HoangDungOrderItemInput {
  itemId: number
  quantity: number
}

export interface HoangDungOrderInput {
  fullName: string
  phone: string | null
  note: string | null
  items: HoangDungOrderItemInput[]
}

// Số điện thoại VN. Dùng chung PHONE_RE/normalizePhone với hệ thống chính rồi
// chuẩn hóa thêm +84 → 0 để "0912..." và "+84912..." coi là CÙNG 1 số (chặn trùng).
export const HOANGDUNG_PHONE_RE = /^(0|\+84)[0-9]{9,10}$/

export function canonicalHoangDungPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s.-]/g, '')
  return cleaned.replace(/^\+84/, '0')
}

// Dùng cho client bật/tắt nút "Tiếp tục" — khớp đúng chuẩn với server.
export function isValidHoangDungPhone(raw: string): boolean {
  return HOANGDUNG_PHONE_RE.test(raw.trim().replace(/[\s.-]/g, ''))
}

// opts.requirePhone=false (mặc định true): dùng khi CHỦ đặt đơn hộ khách — không bắt nhập SĐT
// (đơn tính theo tài khoản admin). Nếu có nhập & hợp lệ thì vẫn lưu, nhập sai thì bỏ qua (null).
export function validateHoangDungOrderInput(
  body: unknown,
  opts?: { requirePhone?: boolean }
): { ok: true; data: HoangDungOrderInput } | { ok: false; error: string } {
  const requirePhone = opts?.requirePhone !== false
  const b = body as Record<string, unknown> | null
  const fullName = typeof b?.fullName === 'string' ? b.fullName.trim() : ''
  const phoneRaw = typeof b?.phone === 'string' ? b.phone.trim().replace(/[\s.-]/g, '') : ''
  const note = typeof b?.note === 'string' ? b.note.trim() : ''
  const rawItems = b?.items

  if (!fullName) return { ok: false, error: 'Họ tên không được để trống' }
  if (fullName.length > 100) return { ok: false, error: 'Họ tên quá dài (tối đa 100 ký tự)' }
  let phone: string | null
  if (requirePhone) {
    if (!phoneRaw) return { ok: false, error: 'Số điện thoại không được để trống' }
    if (!HOANGDUNG_PHONE_RE.test(phoneRaw)) return { ok: false, error: 'Số điện thoại không hợp lệ (VD: 0912345678)' }
    phone = canonicalHoangDungPhone(phoneRaw)
  } else {
    phone = phoneRaw && HOANGDUNG_PHONE_RE.test(phoneRaw) ? canonicalHoangDungPhone(phoneRaw) : null
  }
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

  return { ok: true, data: { fullName, phone, note: note || null, items } }
}
