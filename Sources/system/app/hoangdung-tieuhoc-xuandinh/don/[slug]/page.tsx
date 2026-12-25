import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'

export const dynamic = 'force-dynamic'

// URL cũ — giữ lại để không vỡ bookmark cũ, luôn chuyển hướng sang
// /quan-ly-hoa-don/[alias]/don/[slug]. Giữ nguyên tiêu chí bảo mật cũ: không đăng nhập
// hoặc không phải chủ hóa đơn thì không phân biệt được (notFound chung).
export default async function LegacyHoangDungOrderDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await getHoangDungSession()
  if (!session) notFound()

  const { slug } = await params
  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    select: { ownerId: true, owner: { select: { alias: true } } },
  })
  if (!invoice || invoice.ownerId !== session.id) notFound()

  redirect(`/quan-ly-hoa-don/${invoice.owner.alias}/don/${slug}`)
}
