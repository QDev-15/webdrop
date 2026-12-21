import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateOrderToken, hashOrderToken } from '@/lib/hoangdungAuth'
import { validateHoangDungOrderInput } from '@/lib/hoangdungValidation'

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: { items: true },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  const body = await req.json().catch(() => null)
  const result = validateHoangDungOrderInput(body)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  // Chặn itemId không thuộc hóa đơn này (vd đoán/ghép itemId của hóa đơn khác)
  const validItemIds = new Set(invoice.items.map((it) => it.id))
  const invalidItem = result.data.items.find((it) => !validItemIds.has(it.itemId))
  if (invalidItem) return NextResponse.json({ error: 'Mặt hàng không hợp lệ' }, { status: 400 })

  const token = generateOrderToken()
  const order = await prisma.hoangDungOrder.create({
    data: {
      invoiceId: invoice.id,
      fullName: result.data.fullName,
      note: result.data.note,
      tokenHash: hashOrderToken(token),
      items: { create: result.data.items.map((it) => ({ itemId: it.itemId, quantity: it.quantity })) },
    },
    include: { items: true },
  })

  return NextResponse.json({
    order: {
      id: order.id,
      fullName: order.fullName,
      note: order.note,
      items: order.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
    },
    token, // chỉ trả về đúng 1 lần ở đây — client lưu localStorage để sau này tự xóa dòng của mình
  }, { status: 201 })
}
