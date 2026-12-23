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
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  })
  if (!invoice) return { robots: noIndex }

  const admin = await prisma.hoangDungAdmin.findFirst({
    orderBy: { id: 'asc' },
    select: { avatarUrl: true },
  })
  const avatar = admin?.avatarUrl && /^https?:\/\//.test(admin.avatarUrl) ? admin.avatarUrl : null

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
