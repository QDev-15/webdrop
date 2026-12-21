import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { id: invoiceId },
    include: { orders: { orderBy: { createdAt: 'asc' } } },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  return NextResponse.json({ invoice })
}
