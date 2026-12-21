import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getHoangDungSession } from '@/lib/hoangdungAuth'

export const dynamic = 'force-dynamic'

// Upload avatar qua imgBB (dùng chung IMGBB_API_KEY với hệ thống chính), lưu URL vào
// hoang_dung_admins.avatar_url. Cùng pattern với app/api/account/avatar.
const MAX_SIZE = 32 * 1024 * 1024 // imgBB tối đa 32MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff']

export async function POST(req: NextRequest) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })

  const apiKey = process.env.IMGBB_API_KEY
  if (!apiKey || apiKey.startsWith('your_')) {
    return NextResponse.json(
      { error: process.env.NODE_ENV === 'development'
          ? 'Chưa có IMGBB_API_KEY trong .env. Lấy miễn phí tại https://imgbb.com/api'
          : 'Dịch vụ upload chưa sẵn sàng, vui lòng thử lại sau.' },
      { status: 503 }
    )
  }

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return NextResponse.json({ error: 'Không đọc được file upload' }, { status: 400 })
  }

  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'Thiếu file ảnh' }, { status: 400 })
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: 'Chỉ chấp nhận ảnh JPG, PNG, WebP, GIF, BMP hoặc TIFF' }, { status: 400 })
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: 'Ảnh quá lớn — tối đa 32MB' }, { status: 400 })
  }

  const buffer = await file.arrayBuffer()
  const base64 = Buffer.from(buffer).toString('base64')

  const body = new URLSearchParams()
  body.append('image', base64)
  body.append('name', `hoangdung-avatar-${session.id}-${Date.now()}`)

  let result: { data: { url: string; display_url: string }; success: boolean }
  try {
    const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, { method: 'POST', body })
    result = await res.json()
    if (!res.ok || !result.success) {
      console.error('[hoangdung imgBB error]', result)
      return NextResponse.json({ error: 'Upload thất bại, vui lòng thử lại' }, { status: 500 })
    }
  } catch (e) {
    console.error('[hoangdung imgBB fetch error]', e)
    return NextResponse.json({ error: 'Lỗi kết nối đến dịch vụ upload' }, { status: 502 })
  }

  const admin = await prisma.hoangDungAdmin.update({
    where: { id: session.id },
    data: { avatarUrl: result.data.display_url },
    select: { avatarUrl: true },
  })

  return NextResponse.json({ ok: true, url: admin.avatarUrl })
}
