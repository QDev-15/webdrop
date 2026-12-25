import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'

export const dynamic = 'force-dynamic'

// URL cũ (thời còn 1 tài khoản duy nhất, trước khi lên multi-tenant) — giữ lại để không
// vỡ bookmark cũ, luôn chuyển hướng sang /quan-ly-hoa-don[/alias] theo đúng tài khoản.
export default async function LegacyHoangDungEntryPage() {
  const session = await getHoangDungSession()
  if (session) {
    const account = await prisma.hoangDungAdmin.findUnique({ where: { id: session.id }, select: { alias: true } })
    if (account) redirect(`/quan-ly-hoa-don/${account.alias}`)
  }
  redirect('/quan-ly-hoa-don')
}
