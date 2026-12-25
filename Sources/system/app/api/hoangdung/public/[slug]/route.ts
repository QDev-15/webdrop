import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await getHoangDungSession()

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      orders: {
        orderBy: { createdAt: 'asc' },
        include: { items: true },
      },
    },
  })
  if (!invoice) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })

  // Multi-tenant: SĐT khách là dữ liệu riêng tư — chỉ trả cho ĐÚNG chủ hóa đơn này,
  // không phải bất kỳ ai đang đăng nhập (tenant khác không được thấy SĐT của người lạ).
  const isOwner = session?.id === invoice.ownerId

  // Không trả tokenHash ra ngoài — đó là bí mật dùng để xác thực xóa đơn.
  return NextResponse.json({
    invoice: {
      publicSlug: invoice.publicSlug,
      title: invoice.title,
      completed: invoice.completed,
      items: invoice.items.map((it) => ({
        id: it.id,
        name: it.name,
        unitPrice: it.unitPrice,
        unit: it.unit,
      })),
      orders: invoice.orders.map((o) => ({
        id: o.id,
        fullName: o.fullName,
        phone: isOwner ? o.phone : null,
        note: o.note,
        paid: o.paid,
        cancelled: o.cancelled,
        items: o.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
      })),
    },
  })
}
