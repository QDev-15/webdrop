import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import OrderBoard from '@/components/hoangdung/OrderBoard'

export const dynamic = 'force-dynamic'

export const metadata = {
  robots: { index: false, follow: false },
}

export default async function HoangDungOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  // Ngân hàng để sinh QR thanh toán — lấy từ hồ sơ chủ (tính năng 1 chủ sở hữu; nếu sau này
  // nhiều admin cần link invoice→admin, xem CLAUDE.md). Chỉ trả khi đã cấu hình đủ 4 field.
  const admin = await prisma.hoangDungAdmin.findFirst({
    orderBy: { id: 'asc' },
    select: { sepayBankName: true, sepayBankCode: true, sepayAccountNo: true, sepayAccountName: true },
  })
  const bank = admin && admin.sepayBankName && admin.sepayBankCode && admin.sepayAccountNo && admin.sepayAccountName
    ? { bankName: admin.sepayBankName, bankCode: admin.sepayBankCode, accountNo: admin.sepayAccountNo, accountName: admin.sepayAccountName }
    : null

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  })
  if (!invoice) notFound()

  return (
    <OrderBoard
      bank={bank}
      invoice={{
        publicSlug: invoice.publicSlug,
        title: invoice.title,
        completed: invoice.completed,
        items: invoice.items.map((it) => ({ id: it.id, name: it.name, unitPrice: it.unitPrice, unit: it.unit })),
      }}
    />
  )
}
