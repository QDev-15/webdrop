import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import OrderBoard from '@/components/hoangdung/OrderBoard'

export const dynamic = 'force-dynamic'

export const metadata = {
  robots: { index: false, follow: false },
}

export default async function HoangDungOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const invoiceId = parseInt(id, 10)
  if (!Number.isInteger(invoiceId)) notFound()

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { id: invoiceId },
    include: { orders: { orderBy: { createdAt: 'asc' } } },
  })
  if (!invoice) notFound()

  return (
    <OrderBoard
      invoice={{
        id: invoice.id,
        title: invoice.title,
        unitPrice: invoice.unitPrice,
        unit: invoice.unit,
        totalQuantity: invoice.totalQuantity,
        orders: invoice.orders.map((o) => ({
          id: o.id,
          fullName: o.fullName,
          quantity: o.quantity,
          note: o.note,
        })),
      }}
    />
  )
}
