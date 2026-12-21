import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import OrderBoard from '@/components/hoangdung/OrderBoard'

export const dynamic = 'force-dynamic'

export const metadata = {
  robots: { index: false, follow: false },
}

export default async function HoangDungOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      orders: { orderBy: { createdAt: 'asc' }, include: { items: true } },
    },
  })
  if (!invoice) notFound()

  return (
    <OrderBoard
      invoice={{
        publicSlug: invoice.publicSlug,
        title: invoice.title,
        items: invoice.items.map((it) => ({
          id: it.id,
          name: it.name,
          unitPrice: it.unitPrice,
          unit: it.unit,
          targetQuantity: it.targetQuantity,
        })),
        orders: invoice.orders.map((o) => ({
          id: o.id,
          fullName: o.fullName,
          note: o.note,
          items: o.items.map((oi) => ({ itemId: oi.itemId, quantity: oi.quantity })),
        })),
      }}
    />
  )
}
