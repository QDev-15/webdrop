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
  if (invoice.completed) {
    return NextResponse.json({ error: 'Đơn hàng đã hoàn thành — không thể đặt thêm' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const result = validateHoangDungOrderInput(body)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  // Chặn itemId không thuộc hóa đơn này (vd đoán/ghép itemId của hóa đơn khác)
  const validItemIds = new Set(invoice.items.map((it) => it.id))
  const invalidItem = result.data.items.find((it) => !validItemIds.has(it.itemId))
  if (invalidItem) return NextResponse.json({ error: 'Mặt hàng không hợp lệ' }, { status: 400 })

  // 1 SĐT đặt được NHIỀU đơn, NHƯNG chỉ khi KHÔNG còn đơn nào chưa thanh toán: phải thanh
  // toán xong (hoặc được chủ hủy) đơn hiện tại rồi mới đặt đơn mới. Tránh 1 người tạo nhiều
  // đơn treo chưa trả tiền. (Đơn đã hủy = đã xóa nên không tính; đơn đã paid thì không chặn.)
  const unpaid = await prisma.hoangDungOrder.findFirst({
    where: { invoiceId: invoice.id, phone: result.data.phone, paid: false },
    select: { id: true },
  })
  if (unpaid) {
    return NextResponse.json(
      { error: 'Bạn đang có 1 đơn chưa thanh toán. Hãy thanh toán (hoặc nhờ chủ hủy) đơn đó trước khi đặt đơn mới.' },
      { status: 409 }
    )
  }

  const token = generateOrderToken()
  const order = await prisma.hoangDungOrder.create({
    data: {
      invoiceId: invoice.id,
      fullName: result.data.fullName,
      phone: result.data.phone,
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
      phone: order.phone,
      note: order.note,
      paid: order.paid,
      items: order.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
    },
    token, // chỉ trả về đúng 1 lần ở đây — client lưu localStorage để sau này tự xóa dòng của mình
  }, { status: 201 })
}
