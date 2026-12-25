import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { timingSafeEqual } from 'crypto'
import { getSepayApiKey } from '@/lib/sepay'
import { confirmOrderPayment } from '@/lib/orderConfirm'

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

function ok()  { return NextResponse.json({ success: true }) }
function skip() { return NextResponse.json({ success: true, skipped: true }) }

// Parse mã đơn hàng từ nội dung chuyển khoản — dạng WDXXXXXXXX (mới) hoặc WD-XXXXXXXX (cũ)
function extractOrderCode(content: string): string | null {
  const m = content.match(/WD-?[A-Z0-9]{5,12}/i)
  return m ? m[0].toUpperCase() : null
}

// Parse mã đơn BÁNH CHƯNG TẾT — dạng HD{id} (vd "HD123"), id là số nguyên dương.
// Tách biệt hoàn toàn với WD; mã QR của tính năng bánh chưng nhúng nội dung "HD{orderId}".
function extractHoangDungOrderId(content: string): number | null {
  const m = content.match(/HD-?(\d{1,12})/i)
  if (!m) return null
  const id = parseInt(m[1], 10)
  return Number.isInteger(id) && id > 0 ? id : null
}

// Xử lý thanh toán cho 1 đơn bánh chưng Tết. Nhánh ĐỘC LẬP với luồng WD — không đụng
// bảng Order / confirmOrderPayment của webdrop.store. Idempotent, có kiểm số tiền.
// restrictToOwnerId: khi request được xác thực bằng API Key RIÊNG của 1 tenant (không phải
// key chung hệ thống) — bắt buộc đơn này phải thuộc đúng hóa đơn của tenant đó, chặn tenant A
// dùng key của mình xác nhận nhầm/giả đơn của tenant B (multi-tenant, xem CLAUDE.md).
async function handleHoangDungSepay(orderId: number, transferAmount: number, restrictToOwnerId?: number): Promise<NextResponse> {
  const order = await prisma.hoangDungOrder.findUnique({
    where: { id: orderId },
    include: { items: true, invoice: { include: { items: { select: { id: true, unitPrice: true } } } } },
  })
  if (!order) return skip()
  if (order.paid) return skip() // đã thanh toán (tích tay hoặc SePay trước đó) — bỏ qua
  if (restrictToOwnerId !== undefined && order.invoice.ownerId !== restrictToOwnerId) {
    console.warn(`[sepay] Đơn bánh chưng HD${orderId}: API Key của tenant ${restrictToOwnerId} không khớp chủ hóa đơn (ownerId=${order.invoice.ownerId}) — từ chối.`)
    return skip()
  }

  // Số tiền kỳ vọng = Σ (số lượng × đơn giá) các mặt hàng của đơn
  const priceOf: Record<number, number> = {}
  for (const it of order.invoice.items) priceOf[it.id] = it.unitPrice
  const expected = order.items.reduce((s, oi) => s + oi.quantity * (priceOf[oi.itemId] ?? 0), 0)

  // Cho phép sai lệch tối đa 1000đ (phí). Nếu không tính được tổng (>0) thì vẫn ghi nhận.
  if (expected > 0 && transferAmount < expected - 1000) {
    console.warn(`[sepay] Đơn bánh chưng HD${orderId}: thiếu tiền (nhận ${transferAmount}, cần ${expected})`)
    return skip()
  }

  await prisma.hoangDungOrder.update({
    where: { id: orderId },
    data: { paid: true, paidVia: 'sepay', paidAmount: Math.trunc(transferAmount) },
  })
  console.log(`[sepay] Đơn bánh chưng HD${orderId} đã thanh toán (${transferAmount}đ)`)
  return ok()
}

export async function POST(req: NextRequest) {
  // 1. Xác thực API Key — Sepay gửi dạng "Apikey XXXX". Chấp nhận 2 loại key:
  //    (a) key chung hệ thống (getSepayApiKey) — xử lý WD như cũ + HD không giới hạn chủ sở
  //        hữu (tiền đổ vào ngân hàng chung của anh Quỳnh, mọi tenant mặc định dùng chung hợp lệ).
  //    (b) key RIÊNG của 1 tenant (HoangDungAdmin.sepayApiKey, tự đăng ký SePay cho ngân hàng
  //        của chính họ) — CHỈ xử lý nhánh HD, bắt buộc khớp đúng chủ hóa đơn (chống gian lận chéo).
  const authHeader = req.headers.get('authorization') ?? ''
  const token = authHeader.replace(/^Apikey\s+/i, '').trim()
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const sepayApiKey = await getSepayApiKey()
  const isGlobalKey = !!sepayApiKey && safeEqual(token, sepayApiKey)

  let tenantOwnerId: number | undefined
  if (!isGlobalKey) {
    const tenants = await prisma.hoangDungAdmin.findMany({
      where: { sepayApiKey: { not: null } },
      select: { id: true, sepayApiKey: true },
    })
    const matched = tenants.find((t) => safeEqual(token, t.sepayApiKey!))
    if (!matched) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    tenantOwnerId = matched.id
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // 2. Chỉ xử lý giao dịch tiền vào
  const transferType = (body.transferType as string) ?? ''
  if (transferType && transferType !== 'in') return skip()

  const content        = String(body.content ?? body.description ?? '')
  const transferAmount = Number(body.transferAmount ?? body.amount ?? 0)

  // Key riêng của tenant: CHỈ xử lý HD, không cho chạm vào luồng WD của webdrop.store.
  if (tenantOwnerId !== undefined) {
    const hdOrderId = extractHoangDungOrderId(content)
    if (hdOrderId !== null) return handleHoangDungSepay(hdOrderId, transferAmount, tenantOwnerId)
    return skip()
  }

  // 3. Tìm mã đơn trong nội dung chuyển khoản
  const orderCode = extractOrderCode(content)

  // 3b. Không phải mã WD → thử mã HD (đơn bánh chưng Tết). Tạm thời cả 2 tính năng dùng
  //     CHUNG endpoint webhook này (cùng 1 tài khoản SePay), phân biệt bằng tiền tố mã.
  //     SePay gửi MỌI giao dịch của tài khoản tới đây nên phải tự lọc theo tiền tố.
  if (!orderCode) {
    const hdOrderId = extractHoangDungOrderId(content)
    if (hdOrderId !== null) return handleHoangDungSepay(hdOrderId, transferAmount)
    return skip()
  }

  // 4. Tìm đơn hàng (chỉ để kiểm tra tồn tại + số tiền — confirmOrderPayment tự query lại)
  const order = await prisma.order.findUnique({ where: { code: orderCode } })
  if (!order) return skip()

  // 5. Idempotent — đã xử lý rồi thì bỏ qua
  if (order.paidAt !== null) return skip()

  // 6. Kiểm tra số tiền (cho phép sai lệch tối đa 1000đ do phí)
  const expected = Number(order.total)
  if (transferAmount < expected - 1000) {
    console.warn(`[sepay] Đơn ${orderCode}: thiếu tiền (nhận ${transferAmount}, cần ${expected})`)
    return skip()
  }

  // 7. Xác nhận thanh toán — logic dùng chung với admin "Xác nhận thủ công"
  //    Bọc try/catch: nếu confirmOrderPayment lỗi (bug, DB tạm gián đoạn...), trả 500 rõ ràng để
  //    Sepay tự retry theo cơ chế của họ, thay vì để lỗi không kiểm soát rơi ra ngoài.
  try {
    const result = await confirmOrderPayment(orderCode, `Thanh toán tự động qua Sepay — ${body.referenceCode ?? ''}`)
    if (!result.ok) return skip()
  } catch (e) {
    console.error(`[sepay] Lỗi xác nhận đơn ${orderCode}:`, e)
    return NextResponse.json({ error: 'Internal error, please retry' }, { status: 500 })
  }

  console.log(`[sepay] Đơn ${orderCode} đã thanh toán`)
  return ok()
}
