import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'
import HoangDungApp from '@/components/hoangdung/HoangDungApp'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Quản lý hóa đơn',
  robots: { index: false, follow: false },
}

// URL riêng theo alias của từng tenant. Quyền xem/sửa KHÔNG dựa vào alias trong URL —
// alias chỉ để điều hướng/hiển thị đẹp; mọi kiểm tra quyền thật sự dựa vào session.id
// (xem CLAUDE.md mục multi-tenant). Nếu alias trên URL không khớp đúng tài khoản đang
// đăng nhập (sai case, đổi alias, hoặc alias của người khác) → chuyển hướng về đúng URL.
export default async function QuanLyHoaDonAliasPage({ params }: { params: Promise<{ alias: string }> }) {
  const { alias } = await params
  const session = await getHoangDungSession()
  if (!session) return <HoangDungApp isLoggedIn={false} alias={null} />

  const account = await prisma.hoangDungAdmin.findUnique({ where: { id: session.id }, select: { alias: true } })
  if (!account) return <HoangDungApp isLoggedIn={false} alias={null} />

  if (account.alias !== alias) redirect(`/quan-ly-hoa-don/${account.alias}`)

  return <HoangDungApp isLoggedIn={true} alias={account.alias} />
}
