import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import OrderBoard from '@/components/hoangdung/OrderBoard'
import { getHoangDungPublicInvoiceData } from '@/lib/hoangdungPublicInvoice'

export const dynamic = 'force-dynamic'

function fmtThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

// Link thứ 2 cho cùng 1 hóa đơn: vẫn đặt được hàng như `/hoangdung/[slug]`, nhưng thêm
// `showAllOrders` — ai mở link này cũng thấy TOÀN BỘ đơn của mọi người (tên, số lượng, ghi
// chú, trạng thái — KHÔNG có SĐT của người khác), chỉ sửa/xóa được đúng đơn của chính mình.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const noIndex = { index: false, follow: false }
  const { slug } = await params
  const data = await getHoangDungPublicInvoiceData(slug)
  if (!data) return { robots: noIndex }

  const itemsLine = data.items.map((it) => `${it.name}: ${fmtThousands(it.unitPrice)}đ/${it.unit}`).join(' • ')
  const title = data.title
  const description = data.completed
    ? (itemsLine ? `Đơn đã chốt • ${itemsLine}` : 'Đơn đã chốt.')
    : itemsLine
      ? `Xem danh sách & đặt hàng • ${itemsLine}`
      : 'Xem danh sách & đặt hàng.'

  return {
    title,
    description,
    robots: noIndex,
    openGraph: {
      title,
      description,
      type: 'website',
      ...(data.ownerAvatarUrl ? { images: [{ url: data.ownerAvatarUrl, alt: title }] } : {}),
    },
    twitter: {
      card: 'summary',
      title,
      description,
      ...(data.ownerAvatarUrl ? { images: [data.ownerAvatarUrl] } : {}),
    },
  }
}

export default async function HoangDungSharedOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getHoangDungPublicInvoiceData(slug)
  if (!data) notFound()

  return (
    <OrderBoard
      bank={data.bank}
      showAllOrders
      invoice={{
        publicSlug: data.publicSlug,
        title: data.title,
        completed: data.completed,
        items: data.items,
      }}
    />
  )
}
