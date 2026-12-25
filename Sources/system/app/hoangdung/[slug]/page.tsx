import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import OrderBoard from '@/components/hoangdung/OrderBoard'

export const dynamic = 'force-dynamic'

// Định dạng số có dấu chấm hàng nghìn (bản server, không import từ component 'use client').
function fmtThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

// ─── Preview khi chia sẻ link cho khách (Zalo/Messenger/Facebook…) ───
// Ảnh = avatar của chủ hóa đơn (imgBB, URL tuyệt đối); tiêu đề = tên hóa đơn;
// mô tả = danh sách mặt hàng + giá bán để khách biết ngay đang đặt gì.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const noIndex = { index: false, follow: false }
  const { slug } = await params

  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      owner: { select: { avatarUrl: true } },
    },
  })
  if (!invoice) return { robots: noIndex }

  const avatar = invoice.owner.avatarUrl && /^https?:\/\//.test(invoice.owner.avatarUrl) ? invoice.owner.avatarUrl : null

  const itemsLine = invoice.items.map((it) => `${it.name}: ${fmtThousands(it.unitPrice)}đ/${it.unit}`).join(' • ')
  const title = invoice.title
  const description = invoice.completed
    ? (itemsLine ? `Đơn đã chốt • ${itemsLine}` : 'Đơn đã chốt.')
    : itemsLine
      ? `Mời bạn đặt hàng • ${itemsLine}`
      : 'Mời bạn đặt hàng.'

  return {
    title,
    description,
    robots: noIndex,
    openGraph: {
      title,
      description,
      type: 'website',
      ...(avatar ? { images: [{ url: avatar, alt: title }] } : {}),
    },
    twitter: {
      card: 'summary',
      title,
      description,
      ...(avatar ? { images: [avatar] } : {}),
    },
  }
}

export default async function HoangDungOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  // Multi-tenant: ngân hàng để sinh QR thanh toán lấy từ hồ sơ ĐÚNG chủ hóa đơn này
  // (không còn "admin đầu tiên" — mỗi tenant có thể cấu hình ngân hàng riêng).
  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      owner: { select: { sepayBankName: true, sepayBankCode: true, sepayAccountNo: true, sepayAccountName: true } },
    },
  })
  if (!invoice) notFound()

  const { owner } = invoice
  const bank = owner.sepayBankName && owner.sepayBankCode && owner.sepayAccountNo && owner.sepayAccountName
    ? { bankName: owner.sepayBankName, bankCode: owner.sepayBankCode, accountNo: owner.sepayAccountNo, accountName: owner.sepayAccountName }
    : null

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
