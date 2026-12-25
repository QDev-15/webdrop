import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'
import HoangDungApp from '@/components/hoangdung/HoangDungApp'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Quản lý hóa đơn',
  robots: { index: false, follow: false },
}

// Cổng vào chung — mỗi tenant có URL riêng /quan-ly-hoa-don/[alias]. Trang này chỉ hiện
// form đăng nhập; đã đăng nhập sẵn thì chuyển thẳng sang URL riêng của chính họ.
export default async function QuanLyHoaDonEntryPage() {
  const session = await getHoangDungSession()
  if (session) {
    const account = await prisma.hoangDungAdmin.findUnique({ where: { id: session.id }, select: { alias: true } })
    if (account) redirect(`/quan-ly-hoa-don/${account.alias}`)
  }
  return <HoangDungApp isLoggedIn={false} alias={null} />
}
