import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  verifyPassword,
  createHoangDungSessionToken,
  getHoangDungSessionCookieOptions,
} from '@/lib/hoangdungAuth'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const username = typeof body?.username === 'string' ? body.username.trim() : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!username || !password) {
    return NextResponse.json({ error: 'Thiếu tên đăng nhập hoặc mật khẩu' }, { status: 400 })
  }

  // Tên đăng nhập KHÔNG phân biệt hoa/thường ("Admin" = "admin"). Dùng findFirst + mode
  // 'insensitive' (Postgres) thay cho findUnique (findUnique chỉ khớp chính xác case).
  const admin = await prisma.hoangDungAdmin.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
  })
  if (!admin || !verifyPassword(password, admin.password)) {
    return NextResponse.json({ error: 'Sai tên đăng nhập hoặc mật khẩu' }, { status: 401 })
  }
  if (!admin.active) {
    return NextResponse.json({ error: 'Tài khoản đã bị khóa' }, { status: 403 })
  }

  const token = createHoangDungSessionToken({ id: admin.id, username: admin.username })
  // Trả alias để client điều hướng đúng URL riêng của tenant (/quan-ly-hoa-don/[alias]).
  const res = NextResponse.json({ ok: true, alias: admin.alias })
  res.cookies.set({ ...getHoangDungSessionCookieOptions(), value: token })
  return res
}
