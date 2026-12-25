import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import OwnerDetailBoard from '@/components/hoangdung/OwnerDetailBoard'
import { getHoangDungSession } from '@/lib/hoangdungAuth'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Chi tiết hóa đơn — Quản lý hóa đơn',
  robots: { index: false, follow: false },
}

// Trang CHI TIẾT đơn — route riêng, chỉ chủ (hd_session) vào được. Không dùng ?view=owner
// trên trang order công khai nữa (tránh người lạ vào nhầm bằng cách sửa URL).
export default async function HoangDungOrderDetailPage({ params }: { params: Promise<{ alias: string; slug: string }> }) {
  const session = await getHoangDungSession()
  if (!session) notFound()

  const { alias, slug } = await params

  // Ngân hàng để sinh QR thanh toán cho chủ gửi khách (giống trang order công khai) — lấy
  // từ hồ sơ ĐÚNG chủ hóa đơn này (multi-tenant), đồng thời dùng owner.id để kiểm tra sở hữu.
  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      orders: { orderBy: { createdAt: 'asc' }, include: { items: true } },
      owner: { select: { id: true, alias: true, sepayBankName: true, sepayBankCode: true, sepayAccountNo: true, sepayAccountName: true } },
    },
  })
  if (!invoice) notFound()
  // Chỉ CHỦ của hóa đơn này mới xem được — tenant khác dù biết publicSlug cũng không vào được.
  if (invoice.owner.id !== session.id) notFound()

  // Alias trên URL không khớp (sai case, hoặc chủ vừa đổi alias) → chuyển hướng về đúng URL.
  if (invoice.owner.alias !== alias) redirect(`/quan-ly-hoa-don/${invoice.owner.alias}/don/${slug}`)

  const { owner } = invoice
  const bank = owner.sepayBankName && owner.sepayBankCode && owner.sepayAccountNo && owner.sepayAccountName
    ? { bankName: owner.sepayBankName, bankCode: owner.sepayBankCode, accountNo: owner.sepayAccountNo, accountName: owner.sepayAccountName }
    : null

  return (
    <OwnerDetailBoard
      alias={owner.alias}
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
