import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'
import { validateHoangDungInvoiceInput } from '@/lib/hoangdungValidation'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const invoice = await prisma.hoangDungInvoice.findUnique({ where: { id: invoiceId } })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  return NextResponse.json({ invoice })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const body = await req.json().catch(() => null)
  const result = validateHoangDungInvoiceInput(body)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  try {
    const invoice = await prisma.hoangDungInvoice.update({
      where: { id: invoiceId },
      data: result.data,
    })
    return NextResponse.json({ invoice })
  } catch {
    return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  }
}
