import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession, hashPassword } from '@/lib/auth'

// PATCH { active: boolean } → khóa/mở khóa đăng nhập (KHÔNG xóa dữ liệu hóa đơn).
// PATCH { password: string } → superadmin đặt lại mật khẩu hộ (không có flow quên mật khẩu).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'superadmin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const userId = parseInt(id, 10)
  if (!Number.isInteger(userId)) return NextResponse.json({ error: 'ID không hợp lệ' }, { status: 400 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null

  if (typeof body?.active === 'boolean') {
    const result = await prisma.hoangDungAdmin.updateMany({ where: { id: userId }, data: { active: body.active } })
    if (result.count === 0) return NextResponse.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 })
    return NextResponse.json({ ok: true, active: body.active })
  }

  if (typeof body?.password === 'string') {
    if (body.password.length < 6) {
      return NextResponse.json({ error: 'Mật khẩu phải ít nhất 6 ký tự' }, { status: 400 })
    }
    const result = await prisma.hoangDungAdmin.updateMany({
      where: { id: userId },
      data: { password: hashPassword(body.password) },
    })
    if (result.count === 0) return NextResponse.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Không có thay đổi hợp lệ' }, { status: 400 })
}
