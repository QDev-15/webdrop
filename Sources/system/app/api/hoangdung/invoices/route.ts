import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'
import { validateHoangDungInvoiceInput } from '@/lib/hoangdungValidation'

export async function GET() {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const invoices = await prisma.hoangDungInvoice.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { orders: true } } },
  })

  return NextResponse.json({
    invoices: invoices.map((inv) => ({
      id: inv.id,
      title: inv.title,
      unitPrice: inv.unitPrice,
      unit: inv.unit,
      totalQuantity: inv.totalQuantity,
      amount: inv.unitPrice * inv.totalQuantity,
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

  const invoice = await prisma.hoangDungInvoice.create({ data: result.data })
  return NextResponse.json({ invoice }, { status: 201 })
}
