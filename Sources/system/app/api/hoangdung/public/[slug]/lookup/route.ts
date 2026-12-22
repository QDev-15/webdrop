import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { HOANGDUNG_PHONE_RE, canonicalHoangDungPhone } from '@/lib/hoangdungValidation'

// Tra đơn theo SĐT (credential của khách trong flow mới): "Tiếp tục" ở bước nhập SĐT,
// và polling để bắt trạng thái đã thanh toán. KHÔNG cần đăng nhập — SĐT là khóa truy cập.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const body = await req.json().catch(() => null)
  const raw = typeof (body as Record<string, unknown> | null)?.phone === 'string' ? (body as Record<string, string>).phone : ''
  const cleaned = raw.trim().replace(/[\s.-]/g, '')
  if (!HOANGDUNG_PHONE_RE.test(cleaned)) {
    return NextResponse.json({ error: 'Số điện thoại không hợp lệ' }, { status: 400 })
  }
  const phone = canonicalHoangDungPhone(raw)

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    select: { id: true, completed: true },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  // 1 SĐT nay có thể có NHIỀU đơn (đã bỏ unique index) — trả về mảng, cũ→mới.
  const orders = await prisma.hoangDungOrder.findMany({
    where: { invoiceId: invoice.id, phone },
    orderBy: { createdAt: 'asc' },
    include: { items: true },
  })

  return NextResponse.json({
    completed: invoice.completed,
    orders: orders.map((order) => ({
      id: order.id,
      fullName: order.fullName,
      note: order.note,
      paid: order.paid,
      cancelled: order.cancelled,
      items: order.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
    })),
  })
}
