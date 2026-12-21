import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyOrderToken } from '@/lib/hoangdungAuth'

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const { slug, orderId } = await params
  const orderIdNum = parseInt(orderId, 10)
  if (!Number.isInteger(orderIdNum)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const body = await req.json().catch(() => null)
  const token = typeof (body as Record<string, unknown> | null)?.token === 'string' ? (body as Record<string, string>).token : ''
  if (!token) return NextResponse.json({ error: 'Thiếu mã xác thực' }, { status: 400 })

  const invoice = await prisma.hoangDungInvoice.findUnique({ where: { publicSlug: slug } })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  const order = await prisma.hoangDungOrder.findFirst({ where: { id: orderIdNum, invoiceId: invoice.id } })
  if (!order) return NextResponse.json({ error: 'Không tìm thấy mục cần xóa' }, { status: 404 })

  if (!verifyOrderToken(token, order.tokenHash)) {
    return NextResponse.json({ error: 'Bạn chỉ có thể xóa dòng đặt hàng của chính mình' }, { status: 403 })
  }

  // deleteMany thay vì delete: không ném lỗi nếu đã bị xóa bởi 1 request khác chạy
  // song song (double-click, 2 tab) — vừa xác thực token xong thì bản ghi biến mất.
  await prisma.hoangDungOrder.deleteMany({ where: { id: orderIdNum } })
  return NextResponse.json({ ok: true })
}
