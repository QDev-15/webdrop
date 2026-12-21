import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession, generatePublicSlug } from '@/lib/hoangdungAuth'
import { validateHoangDungInvoiceInput } from '@/lib/hoangdungValidation'

export async function GET() {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const invoices = await prisma.hoangDungInvoice.findMany({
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
      return {
        id: inv.id,
        publicSlug: inv.publicSlug,
        title: inv.title,
        completed: inv.completed,
        items,
        totalAmount: items.reduce((sum, it) => sum + it.amount, 0),
        paidAmount,
        orderCount: inv._count.orders,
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
