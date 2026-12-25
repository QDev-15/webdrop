import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'
import { validateHoangDungInvoiceInput } from '@/lib/hoangdungValidation'

class InvoiceNotFoundError extends Error {}

// Lấy toàn bộ đơn con của 1 hóa đơn (CHỈ chủ) — dùng cho trang chi tiết poll trạng thái
// thanh toán (bắt được cả xác nhận tự động qua webhook SePay lẫn tích tay từ thiết bị khác).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const invoice = await prisma.hoangDungInvoice.findFirst({
    where: { id: invoiceId, ownerId: session.id },
    select: {
      completed: true,
      orders: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true, fullName: true, phone: true, note: true, paid: true, cancelled: true,
          paidVia: true, paidAmount: true,
          items: { select: { itemId: true, quantity: true } },
        },
      },
    },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  return NextResponse.json({ completed: invoice.completed, orders: invoice.orders })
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
    const invoice = await prisma.$transaction(async (tx) => {
      const existing = await tx.hoangDungInvoice.findFirst({
        where: { id: invoiceId, ownerId: session.id },
        include: { items: true },
      })
      if (!existing) throw new InvoiceNotFoundError()

      await tx.hoangDungInvoice.update({ where: { id: invoiceId }, data: { title: result.data.title } })

      const existingIds = new Set(existing.items.map((it) => it.id))
      const submittedIds = new Set(result.data.items.filter((it) => typeof it.id === 'number').map((it) => it.id as number))

      // Xóa các mặt hàng không còn trong danh sách gửi lên (cascade xóa luôn order_items liên quan)
      const removedIds = [...existingIds].filter((itemId) => !submittedIds.has(itemId))
      if (removedIds.length > 0) {
        await tx.hoangDungInvoiceItem.deleteMany({ where: { id: { in: removedIds }, invoiceId } })
      }

      for (let index = 0; index < result.data.items.length; index++) {
        const it = result.data.items[index]
        if (typeof it.id === 'number' && existingIds.has(it.id)) {
          await tx.hoangDungInvoiceItem.update({
            where: { id: it.id },
            data: { name: it.name, unitPrice: it.unitPrice, unit: it.unit, sortOrder: index },
          })
        } else {
          await tx.hoangDungInvoiceItem.create({
            data: { invoiceId, name: it.name, unitPrice: it.unitPrice, unit: it.unit, sortOrder: index },
          })
        }
      }

      // Dọn các đơn đặt hàng không còn mặt hàng nào (do mặt hàng của nó vừa bị xóa ở trên)
      if (removedIds.length > 0) {
        await tx.hoangDungOrder.deleteMany({ where: { invoiceId, items: { none: {} } } })
      }

      return tx.hoangDungInvoice.findUnique({
        where: { id: invoiceId },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
      })
    })

    return NextResponse.json({ invoice })
  } catch (err) {
    if (err instanceof InvoiceNotFoundError) {
      return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
    }
    console.error('[hoangdung] PUT invoice failed:', err)
    return NextResponse.json({ error: 'Có lỗi xảy ra, vui lòng thử lại' }, { status: 500 })
  }
}

// Đổi trạng thái hoàn thành của hóa đơn (kết thúc / mở lại 1 chuyến hàng).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const body = await req.json().catch(() => null)
  const completed = (body as Record<string, unknown> | null)?.completed
  if (typeof completed !== 'boolean') {
    return NextResponse.json({ error: 'Giá trị trạng thái không hợp lệ' }, { status: 400 })
  }

  try {
    const result = await prisma.hoangDungInvoice.updateMany({
      where: { id: invoiceId, ownerId: session.id },
      data: { completed },
    })
    if (result.count === 0) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
    return NextResponse.json({ ok: true, completed })
  } catch {
    return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  }
}
