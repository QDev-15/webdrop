import { createHmac, createHash, randomBytes, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { hashPassword, verifyPassword } from './auth'
import { prisma } from './prisma'

// Session riêng cho tính năng "Hóa đơn bánh chưng Tết" (route /hoangdung-tieuhoc-xuandinh)
// — hoàn toàn tách biệt khỏi wd_session (admin) và wd_account_session (khách hàng).
// Dùng chung công thức hash mật khẩu (scryptSync) từ src/lib/auth.ts cho đồng bộ.

const COOKIE_NAME = 'hd_session'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 ngày

export { hashPassword, verifyPassword }

export interface HoangDungSessionPayload {
  id: number
  username: string
}

function getSecret(): string {
  const s = process.env.SESSION_SECRET
  if (!s) throw new Error('SESSION_SECRET env var is required')
  return s
}

export function createHoangDungSessionToken(payload: HoangDungSessionPayload): string {
  const secret = getSecret()
  const data = Buffer.from(JSON.stringify({
    ...payload,
    iat: Date.now(),
    exp: Date.now() + COOKIE_MAX_AGE * 1000,
  })).toString('base64url')
  const sig = createHmac('sha256', secret).update(data).digest('base64url')
  return `${data}.${sig}`
}

export function verifyHoangDungSessionToken(token: string): HoangDungSessionPayload | null {
  const secret = getSecret()
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [data, sig] = parts
  const expected = createHmac('sha256', secret).update(data).digest('base64url')
  const sigBuf = Buffer.from(sig, 'base64url')
  const expectedBuf = Buffer.from(expected, 'base64url')
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) return null
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString())
    if (payload.exp && Date.now() > payload.exp) return null
    return payload
  } catch {
    return null
  }
}

export function getHoangDungSessionCookieOptions() {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  }
}

// Kiểm tra thêm `active` từ DB (không chỉ verify chữ ký token) — để khóa tài khoản từ
// webdrop admin có hiệu lực NGAY lập tức, kể cả với phiên đăng nhập cũ còn hạn cookie.
export async function getHoangDungSession(): Promise<HoangDungSessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null
  const payload = verifyHoangDungSessionToken(token)
  if (!payload) return null

  const admin = await prisma.hoangDungAdmin.findUnique({ where: { id: payload.id }, select: { active: true } })
  if (!admin || !admin.active) return null

  return payload
}

export const HOANGDUNG_COOKIE_NAME = COOKIE_NAME

// ─── Slug công khai cho hóa đơn (route /hoangdung/[slug]) — random, không đoán được
// từ id tuần tự, tránh dò link hóa đơn không được chia sẻ cho mình. ───

export function generatePublicSlug(): string {
  return randomBytes(9).toString('base64url') // 12 ký tự URL-safe, ~72 bit entropy
}

// ─── Token "chủ sở hữu" dòng đặt hàng — trả về bản rõ 1 lần duy nhất lúc tạo đơn (client
// lưu localStorage), DB chỉ lưu hash. Dùng để xác thực "xóa dòng đặt hàng của mình" mà
// không cần tài khoản — chặn người khác xóa đơn không phải của họ (IDOR phát hiện lúc review). ───

export function generateOrderToken(): string {
  return randomBytes(24).toString('base64url')
}

export function hashOrderToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function verifyOrderToken(token: string, storedHash: string): boolean {
  const hash = hashOrderToken(token)
  const hashBuf = Buffer.from(hash, 'hex')
  const storedBuf = Buffer.from(storedHash, 'hex')
  return hashBuf.length === storedBuf.length && timingSafeEqual(hashBuf, storedBuf)
}
