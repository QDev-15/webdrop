import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession, hashPassword, verifyPassword } from '@/lib/hoangdungAuth'
import { validateHoangDungBankInput } from '@/lib/hoangdungValidation'

export const dynamic = 'force-dynamic'

// Trả hồ sơ admin hiện tại (KHÔNG trả password). Dùng cho header + trang Hồ sơ.
export async function GET() {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = await prisma.hoangDungAdmin.findUnique({
    where: { id: session.id },
    select: {
      username: true, avatarUrl: true,
      sepayBankName: true, sepayBankCode: true, sepayAccountNo: true, sepayAccountName: true,
    },
  })
  if (!admin) return NextResponse.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 })

  const hasBank = !!(admin.sepayBankName && admin.sepayBankCode && admin.sepayAccountNo && admin.sepayAccountName)
  return NextResponse.json({
    profile: {
      username: admin.username,
      avatarUrl: admin.avatarUrl,
      bank: hasBank
        ? {
            bankName: admin.sepayBankName,
            bankCode: admin.sepayBankCode,
            accountNo: admin.sepayAccountNo,
            accountName: admin.sepayAccountName,
          }
        : null,
    },
  })
}

// Đổi mật khẩu và/hoặc lưu thông tin ngân hàng. Mỗi phần độc lập (gửi phần nào xử lý phần đó).
export async function PUT(req: NextRequest) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 })

  const updateData: Record<string, string | null> = {}

  // ── Đổi mật khẩu ──
  if (body.newPassword !== undefined && body.newPassword !== '') {
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
    if (newPassword.length < 6) return NextResponse.json({ error: 'Mật khẩu mới phải ít nhất 6 ký tự' }, { status: 400 })
    if (newPassword.length > 200) return NextResponse.json({ error: 'Mật khẩu mới quá dài' }, { status: 400 })
    if (!currentPassword) return NextResponse.json({ error: 'Cần nhập mật khẩu hiện tại' }, { status: 400 })

    const admin = await prisma.hoangDungAdmin.findUnique({ where: { id: session.id }, select: { password: true } })
    if (!admin || !verifyPassword(currentPassword, admin.password)) {
      return NextResponse.json({ error: 'Mật khẩu hiện tại không đúng' }, { status: 400 })
    }
    updateData.password = hashPassword(newPassword)
  }

  // ── Lưu thông tin ngân hàng ──
  if (body.bank !== undefined) {
    const result = validateHoangDungBankInput(body.bank)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
    updateData.sepayBankName = result.data?.bankName ?? null
    updateData.sepayBankCode = result.data?.bankCode ?? null
    updateData.sepayAccountNo = result.data?.accountNo ?? null
    updateData.sepayAccountName = result.data?.accountName ?? null
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'Không có thông tin để cập nhật' }, { status: 400 })
  }

  try {
    await prisma.hoangDungAdmin.update({ where: { id: session.id }, data: updateData })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Có lỗi xảy ra, vui lòng thử lại' }, { status: 500 })
  }
}
