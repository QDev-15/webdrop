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
      _count: { select: { orders: true } },
    },
  })

  return NextResponse.json({
    invoices: invoices.map((inv) => ({
      id: inv.id,
      publicSlug: inv.publicSlug,
      title: inv.title,
      items: inv.items.map((it) => ({
        id: it.id,
        name: it.name,
        unitPrice: it.unitPrice,
        unit: it.unit,
        targetQuantity: it.targetQuantity,
        amount: it.unitPrice * it.targetQuantity,
      })),
      totalAmount: inv.items.reduce((sum, it) => sum + it.unitPrice * it.targetQuantity, 0),
      orderCount: inv._count.orders,
    })),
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
          targetQuantity: it.targetQuantity,
          sortOrder: index,
        })),
      },
    },
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  })

  return NextResponse.json({ invoice }, { status: 201 })
}
