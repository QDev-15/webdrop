import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession, hashPassword } from '@/lib/auth'
import { normalizeHoangDungAlias } from '@/lib/hoangdungValidation'

// Quản lý tài khoản "Quản lý hóa đơn" (HoangDungAdmin) từ webdrop admin — superadmin
// CHỈ tạo/khóa/mở khóa/đổi mật khẩu, KHÔNG xem được hóa đơn/đơn hàng của họ (tách biệt rõ
// với session hd_session riêng của chính tính năng này). Xem CLAUDE.md mục multi-tenant.

export async function GET() {
  const session = await getSession()
  if (!session || session.role !== 'superadmin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const users = await prisma.hoangDungAdmin.findMany({
    select: {
      id: true, username: true, alias: true, active: true, createdAt: true,
      _count: { select: { invoices: true } },
    },
    orderBy: { createdAt: 'asc' },
  })
  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id, username: u.username, alias: u.alias, active: u.active, createdAt: u.createdAt,
      invoiceCount: u._count.invoices,
    })),
  })
}

// Sinh alias mặc định (slugify username) cho tài khoản mới, tự thêm hậu tố -2/-3... nếu
// trùng — tenant đổi lại sau trong Hồ sơ nếu muốn.
async function generateUniqueAlias(base: string): Promise<string> {
  const normalized = normalizeHoangDungAlias(base) || 'nguoi-dung'
  let candidate = normalized
  let n = 1
  while (await prisma.hoangDungAdmin.findFirst({ where: { alias: { equals: candidate, mode: 'insensitive' } } })) {
    n++
    candidate = `${normalized}-${n}`
  }
  return candidate
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'superadmin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const username = typeof body?.username === 'string' ? body.username.trim() : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!username || username.length > 50) {
    return NextResponse.json({ error: 'Tên đăng nhập không hợp lệ (tối đa 50 ký tự)' }, { status: 400 })
  }
  if (password.length < 6 || password.length > 200) {
    return NextResponse.json({ error: 'Mật khẩu phải từ 6 đến 200 ký tự' }, { status: 400 })
  }

  const existing = await prisma.hoangDungAdmin.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
  })
  if (existing) return NextResponse.json({ error: 'Tên đăng nhập đã tồn tại' }, { status: 409 })

  try {
    const alias = await generateUniqueAlias(username)
    const user = await prisma.hoangDungAdmin.create({
      data: { username, password: hashPassword(password), alias },
      select: { id: true, username: true, alias: true, active: true, createdAt: true },
    })
    return NextResponse.json({ user: { ...user, invoiceCount: 0 } }, { status: 201 })
  } catch (err: unknown) {
    // Phòng race condition hiếm: 2 request tạo trùng username/alias gần như đồng thời lọt qua
    // check ở trên (username và alias đều @unique — đọc meta.target để báo đúng cột bị trùng).
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
      const target = (err as { meta?: { target?: string[] } }).meta?.target ?? []
      const isAlias = target.includes('alias')
      return NextResponse.json(
        { error: isAlias ? 'Alias tự sinh bị trùng, vui lòng thử tạo lại' : 'Tên đăng nhập đã tồn tại' },
        { status: 409 }
      )
    }
    throw err
  }
}
