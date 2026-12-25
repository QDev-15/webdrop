import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyOrderToken, getHoangDungSession } from '@/lib/hoangdungAuth'
import { validateHoangDungOrderInput, canonicalHoangDungPhone } from '@/lib/hoangdungValidation'

// Sửa đơn — xác thực bằng SĐT (credential của khách trong flow mới): phải gửi đúng SĐT
// khớp với đơn. Thay toàn bộ order_items theo payload mới. Chặn khi hóa đơn đã hoàn thành.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const { slug, orderId } = await params
  const orderIdNum = parseInt(orderId, 10)
  if (!Number.isInteger(orderIdNum)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const body = await req.json().catch(() => null)
  const result = validateHoangDungOrderInput(body) // yêu cầu phone + fullName + items hợp lệ
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    select: { id: true, completed: true, items: { select: { id: true } } },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  if (invoice.completed) return NextResponse.json({ error: 'Đơn hàng đã hoàn thành — không thể chỉnh sửa' }, { status: 403 })

  const order = await prisma.hoangDungOrder.findFirst({ where: { id: orderIdNum, invoiceId: invoice.id } })
  if (!order) return NextResponse.json({ error: 'Không tìm thấy đơn' }, { status: 404 })
  if (!order.phone || order.phone !== result.data.phone) {
    return NextResponse.json({ error: 'Số điện thoại không khớp với đơn này' }, { status: 403 })
  }
  // Đơn đã thanh toán / đã hủy thì KHÔNG cho chỉnh sửa nữa.
  if (order.paid) return NextResponse.json({ error: 'Đơn đã thanh toán — không thể chỉnh sửa' }, { status: 403 })
  if (order.cancelled) return NextResponse.json({ error: 'Đơn đã hủy — không thể chỉnh sửa' }, { status: 403 })

  const validItemIds = new Set(invoice.items.map((it) => it.id))
  if (result.data.items.some((it) => !validItemIds.has(it.itemId))) {
    return NextResponse.json({ error: 'Mặt hàng không hợp lệ' }, { status: 400 })
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.hoangDungOrder.update({
      where: { id: orderIdNum },
      data: { fullName: result.data.fullName, note: result.data.note },
    })
    await tx.hoangDungOrderItem.deleteMany({ where: { orderId: orderIdNum } })
    for (const it of result.data.items) {
      await tx.hoangDungOrderItem.create({ data: { orderId: orderIdNum, itemId: it.itemId, quantity: it.quantity } })
    }
    return tx.hoangDungOrder.findUnique({ where: { id: orderIdNum }, include: { items: true } })
  })

  return NextResponse.json({
    order: {
      id: updated!.id,
      fullName: updated!.fullName,
      note: updated!.note,
      paid: updated!.paid,
      items: updated!.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
    },
  })
}

// Xóa đơn — khách xác thực bằng SĐT khớp đơn (flow mới), hoặc token sở hữu (tương thích cũ).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const { slug, orderId } = await params
  const orderIdNum = parseInt(orderId, 10)
  if (!Number.isInteger(orderIdNum)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  // CHỦ (đang đăng nhập, ĐÚNG là chủ của hóa đơn này) được "Hủy đơn" bất kỳ — kể cả khi hóa
  // đơn đã chốt (sửa đơn đặt nhầm). Multi-tenant: tenant khác đăng nhập không được quyền này.
  const session = await getHoangDungSession()
  const invoiceOwner = await prisma.hoangDungInvoice.findUnique({ where: { publicSlug: slug }, select: { id: true, ownerId: true } })
  if (!invoiceOwner) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  if (session?.id === invoiceOwner.ownerId) {
    const target = await prisma.hoangDungOrder.findFirst({
      where: { id: orderIdNum, invoiceId: invoiceOwner.id },
      select: { id: true, paid: true },
    })
    if (!target) return NextResponse.json({ error: 'Không tìm thấy mục cần xóa' }, { status: 404 })
    if (target.paid) return NextResponse.json({ error: 'Đơn đã thanh toán — không thể hủy' }, { status: 403 })
    await prisma.hoangDungOrder.deleteMany({ where: { id: target.id } })
    return NextResponse.json({ ok: true })
  }

  // ── Khách (không đăng nhập): xác thực bằng SĐT khớp đơn, hoặc token sở hữu (tương thích cũ) ──
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const token = typeof body?.token === 'string' ? body.token : ''
  const phoneRaw = typeof body?.phone === 'string' ? body.phone : ''
  if (!token && !phoneRaw) return NextResponse.json({ error: 'Thiếu thông tin xác thực' }, { status: 400 })

  const invoice = await prisma.hoangDungInvoice.findUnique({ where: { publicSlug: slug } })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  if (invoice.completed) return NextResponse.json({ error: 'Đơn hàng đã hoàn thành — không thể chỉnh sửa' }, { status: 403 })

  const order = await prisma.hoangDungOrder.findFirst({ where: { id: orderIdNum, invoiceId: invoice.id } })
  if (!order) return NextResponse.json({ error: 'Không tìm thấy mục cần xóa' }, { status: 404 })

  const okByToken = token ? verifyOrderToken(token, order.tokenHash) : false
  const okByPhone = phoneRaw && order.phone ? canonicalHoangDungPhone(phoneRaw) === order.phone : false
  if (!okByToken && !okByPhone) {
    return NextResponse.json({ error: 'Xác thực không hợp lệ — không thể xóa đơn này' }, { status: 403 })
  }
  // Đơn đã thanh toán thì KHÔNG cho xóa/hủy.
  if (order.paid) return NextResponse.json({ error: 'Đơn đã thanh toán — không thể hủy' }, { status: 403 })

  // deleteMany thay vì delete: không ném lỗi nếu đã bị xóa bởi 1 request khác chạy song song.
  await prisma.hoangDungOrder.deleteMany({ where: { id: orderIdNum } })
  return NextResponse.json({ ok: true })
}

// Cập nhật đơn con — CHỈ chủ (đang đăng nhập hd_session), không cần token/SĐT. Hai hành động:
//   { cancelled: true/false } → HỦY / khôi phục đơn (soft-cancel, giữ bản ghi).
//   { paid: true/false }      → đánh dấu đã/chưa thanh toán (tích tay).
// Cho phép cả khi hóa đơn đã chốt (đối soát tiền & sửa đơn đặt nhầm thường diễn ra sau khi chốt).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { slug, orderId } = await params
  const orderIdNum = parseInt(orderId, 10)
  if (!Number.isInteger(orderIdNum)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const cancelled = body?.cancelled
  const paid = body?.paid

  const invoice = await prisma.hoangDungInvoice.findUnique({ where: { publicSlug: slug }, select: { id: true, ownerId: true } })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  // Multi-tenant: CHỈ đúng chủ của hóa đơn này mới được tích thanh toán/hủy đơn.
  if (invoice.ownerId !== session.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })

  // ── HỦY / khôi phục đơn (soft-cancel) ──
  if (typeof cancelled === 'boolean') {
    const target = await prisma.hoangDungOrder.findFirst({
      where: { id: orderIdNum, invoiceId: invoice.id },
      select: { id: true, paid: true },
    })
    if (!target) return NextResponse.json({ error: 'Không tìm thấy đơn' }, { status: 404 })
    // Đơn đã thanh toán thì KHÔNG cho hủy (muốn hủy phải bỏ tích thanh toán trước).
    if (cancelled && target.paid) return NextResponse.json({ error: 'Đơn đã thanh toán — không thể hủy' }, { status: 403 })
    await prisma.hoangDungOrder.update({ where: { id: target.id }, data: { cancelled } })
    return NextResponse.json({ ok: true, cancelled })
  }

  // ── Đánh dấu đã/chưa thanh toán ──
  if (typeof paid !== 'boolean') return NextResponse.json({ error: 'Giá trị không hợp lệ' }, { status: 400 })

  // Tích tay = nguồn 'manual'. KHÔNG cho ghi đè giao dịch đã thanh toán qua SePay
  // (tránh làm sai đối soát tự động) — chỉ webhook SePay mới đặt paid_via='sepay'.
  const existing = await prisma.hoangDungOrder.findFirst({
    where: { id: orderIdNum, invoiceId: invoice.id },
    select: { id: true, paidVia: true },
  })
  if (!existing) return NextResponse.json({ error: 'Không tìm thấy đơn' }, { status: 404 })
  if (existing.paidVia === 'sepay') {
    return NextResponse.json({ error: 'Giao dịch đã thanh toán qua SePay — không thể sửa tay' }, { status: 409 })
  }

  await prisma.hoangDungOrder.update({
    where: { id: existing.id },
    data: { paid, paidVia: paid ? 'manual' : null, paidAmount: null },
  })
  return NextResponse.json({ ok: true, paid })
}
