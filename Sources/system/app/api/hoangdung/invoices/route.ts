import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession, generatePublicSlug } from '@/lib/hoangdungAuth'
import { validateHoangDungInvoiceInput } from '@/lib/hoangdungValidation'

// Hash FNV-1a ngắn (base36) — dùng làm token phiên bản link chia sẻ (?v=...).
// Khi nội dung preview đổi (tên/mặt hàng/giá/avatar) → hash đổi → Zalo/Facebook coi
// là URL mới nên quét lại preview; nội dung không đổi → giữ nguyên để tận dụng cache.
function shortHash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

export async function GET() {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Avatar của CHÍNH người đang đăng nhập ảnh hưởng preview hóa đơn của họ → đưa vào token chia sẻ.
  const admin = await prisma.hoangDungAdmin.findUnique({ where: { id: session.id }, select: { avatarUrl: true } })
  const avatarSig = admin?.avatarUrl ?? ''

  // Multi-tenant: chỉ liệt kê hóa đơn của CHÍNH người đang đăng nhập.
  const invoices = await prisma.hoangDungInvoice.findMany({
    where: { ownerId: session.id },
    orderBy: { createdAt: 'desc' },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      orders: { include: { items: true } },
      _count: { select: { orders: true } },
    },
  })

  return NextResponse.json({
    invoices: invoices.map((inv) => {
      // Tổng số lượng đã đặt cho từng mặt hàng = cộng dồn quantity của mọi đơn con
      const priceByItem: Record<number, number> = {}
      const orderedByItem: Record<number, number> = {}
      for (const it of inv.items) { orderedByItem[it.id] = 0; priceByItem[it.id] = it.unitPrice }
      let paidAmount = 0
      for (const order of inv.orders) {
        for (const oi of order.items) {
          orderedByItem[oi.itemId] = (orderedByItem[oi.itemId] ?? 0) + oi.quantity
          // Tiền đã thanh toán = tổng giá trị các đơn con đã tích "đã thanh toán"
          if (order.paid) paidAmount += (priceByItem[oi.itemId] ?? 0) * oi.quantity
        }
      }
      const items = inv.items.map((it) => ({
        id: it.id,
        name: it.name,
        unitPrice: it.unitPrice,
        unit: it.unit,
        orderedQuantity: orderedByItem[it.id] ?? 0,
        amount: it.unitPrice * (orderedByItem[it.id] ?? 0),
      }))
      // Token phiên bản = hash nội dung quyết định preview (tên + mặt hàng/giá + avatar chủ).
      const previewSig = `${inv.title}|${inv.items.map((it) => `${it.name}:${it.unitPrice}:${it.unit}`).join(',')}|${avatarSig}`
      return {
        id: inv.id,
        publicSlug: inv.publicSlug,
        title: inv.title,
        completed: inv.completed,
        items,
        totalAmount: items.reduce((sum, it) => sum + it.amount, 0),
        paidAmount,
        orderCount: inv._count.orders,
        shareVersion: shortHash(previewSig),
      }
    }),
  })
}

export async function POST(req: NextRequest) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const result = validateHoangDungInvoiceInput(body)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  const invoice = await prisma.hoangDungInvoice.create({
    data: {
      ownerId: session.id,
      title: result.data.title,
      publicSlug: generatePublicSlug(),
      items: {
        create: result.data.items.map((it, index) => ({
          name: it.name,
          unitPrice: it.unitPrice,
          unit: it.unit,
          sortOrder: index,
        })),
      },
    },
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  })

  return NextResponse.json({ invoice }, { status: 201 })
}
