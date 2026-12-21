import { getHoangDungSession } from '@/lib/hoangdungAuth'
import HoangDungApp from '@/components/hoangdung/HoangDungApp'

export const metadata = {
  title: 'Quản lý hóa đơn — Hoàng Dũng',
  robots: { index: false, follow: false },
}

export default async function HoangDungTieuHocXuanDinhPage() {
  const session = await getHoangDungSession()
  return <HoangDungApp isLoggedIn={!!session} />
}
