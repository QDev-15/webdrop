import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { validateHoangDungOrderInput } from '@/lib/hoangdungValidation'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  const invoice = await prisma.hoangDungInvoice.findUnique({ where: { id: invoiceId } })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  const body = await req.json().catch(() => null)
  const result = validateHoangDungOrderInput(body)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  const order = await prisma.hoangDungOrder.create({
    data: { ...result.data, invoiceId },
  })

  return NextResponse.json({ order }, { status: 201 })
}
