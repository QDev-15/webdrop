import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import OwnerDetailBoard from '@/components/hoangdung/OwnerDetailBoard'
import { getHoangDungSession } from '@/lib/hoangdungAuth'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Chi tiết hóa đơn — Hoàng Dũng',
  robots: { index: false, follow: false },
}

// Trang CHI TIẾT đơn — route riêng, chỉ chủ (hd_session) vào được. Không dùng ?view=owner
// trên trang order công khai nữa (tránh người lạ vào nhầm bằng cách sửa URL).
export default async function HoangDungOrderDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getHoangDungSession()
  if (!session) notFound()

  const { slug } = await params

  // Ngân hàng để sinh QR thanh toán cho chủ gửi khách (giống trang order công khai).
  const admin = await prisma.hoangDungAdmin.findFirst({
    orderBy: { id: 'asc' },
    select: { sepayBankName: true, sepayBankCode: true, sepayAccountNo: true, sepayAccountName: true },
  })
  const bank = admin && admin.sepayBankName && admin.sepayBankCode && admin.sepayAccountNo && admin.sepayAccountName
    ? { bankName: admin.sepayBankName, bankCode: admin.sepayBankCode, accountNo: admin.sepayAccountNo, accountName: admin.sepayAccountName }
    : null

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      orders: { orderBy: { createdAt: 'asc' }, include: { items: true } },
    },
  })
  if (!invoice) notFound()

  return (
    <OwnerDetailBoard
      bank={bank}
      invoice={{
        id: invoice.id,
        publicSlug: invoice.publicSlug,
        title: invoice.title,
        completed: invoice.completed,
        items: invoice.items.map((it) => ({ id: it.id, name: it.name, unitPrice: it.unitPrice, unit: it.unit })),
        orders: invoice.orders.map((o) => ({
          id: o.id,
          fullName: o.fullName,
          phone: o.phone,
          note: o.note,
          paid: o.paid,
          cancelled: o.cancelled,
          paidVia: o.paidVia,
          paidAmount: o.paidAmount,
          items: o.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
        })),
      }}
    />
  )
}
