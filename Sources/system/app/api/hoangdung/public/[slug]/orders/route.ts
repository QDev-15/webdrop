import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateOrderToken, hashOrderToken, getHoangDungSession } from '@/lib/hoangdungAuth'
import { validateHoangDungOrderInput } from '@/lib/hoangdungValidation'

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  // CHỦ (đang đăng nhập hd_session, ĐÚNG là chủ của hóa đơn này) có thể đặt đơn hộ khách ngay
  // trên trang chi tiết: bỏ qua khóa "đã chốt" và giới hạn "1 đơn treo/SĐT". Multi-tenant: một
  // tenant KHÁC đang đăng nhập không được hưởng quyền này trên hóa đơn không phải của họ.
  const session = await getHoangDungSession()

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: { items: true },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  const isOwner = session?.id === invoice.ownerId
  if (!isOwner && invoice.completed) {
    return NextResponse.json({ error: 'Đơn hàng đã hoàn thành — không thể đặt thêm' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  // Chủ đặt hộ khách KHÔNG bắt buộc nhập SĐT (đơn tính theo tài khoản admin); khách thì bắt buộc.
  const result = validateHoangDungOrderInput(body, { requirePhone: !isOwner })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  // Chặn itemId không thuộc hóa đơn này (vd đoán/ghép itemId của hóa đơn khác)
  const validItemIds = new Set(invoice.items.map((it) => it.id))
  const invalidItem = result.data.items.find((it) => !validItemIds.has(it.itemId))
  if (invalidItem) return NextResponse.json({ error: 'Mặt hàng không hợp lệ' }, { status: 400 })

  // 1 SĐT đặt được NHIỀU đơn, NHƯNG chỉ khi MỌI đơn trước đều đã thanh toán HOẶC đã bị hủy.
  // Tức là còn tồn tại 1 đơn vừa chưa thanh toán vừa chưa bị hủy thì chặn đặt đơn mới — tránh
  // 1 người tạo nhiều đơn treo chưa trả tiền. (Đơn cancelled không tính; đơn paid không chặn.)
  if (!isOwner) {
    const unpaid = await prisma.hoangDungOrder.findFirst({
      where: { invoiceId: invoice.id, phone: result.data.phone, paid: false, cancelled: false },
      select: { id: true },
    })
    if (unpaid) {
      return NextResponse.json(
        { error: 'Bạn đang có 1 đơn chưa thanh toán. Hãy thanh toán (hoặc nhờ chủ hủy) đơn đó trước khi đặt đơn mới.' },
        { status: 409 }
      )
    }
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
