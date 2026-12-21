import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; orderId: string }> }) {
  const { id, orderId } = await params
  const invoiceId = parseInt(id, 10)
  const orderIdNum = parseInt(orderId, 10)
  if (!Number.isInteger(invoiceId) || !Number.isInteger(orderIdNum)) {
    return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })
  }

  const result = await prisma.hoangDungOrder.deleteMany({
    where: { id: orderIdNum, invoiceId },
  })
  if (result.count === 0) return NextResponse.json({ error: 'Không tìm thấy mục cần xóa' }, { status: 404 })

  return NextResponse.json({ ok: true })
}
