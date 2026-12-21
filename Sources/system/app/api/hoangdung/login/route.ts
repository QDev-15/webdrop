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

  const admin = await prisma.hoangDungAdmin.findUnique({ where: { username } })
  if (!admin || !verifyPassword(password, admin.password)) {
    return NextResponse.json({ error: 'Sai tên đăng nhập hoặc mật khẩu' }, { status: 401 })
  }

  const token = createHoangDungSessionToken({ id: admin.id, username: admin.username })
  const res = NextResponse.json({ ok: true })
  res.cookies.set({ ...getHoangDungSessionCookieOptions(), value: token })
  return res
}
