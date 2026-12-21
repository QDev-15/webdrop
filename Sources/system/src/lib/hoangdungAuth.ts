import { createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { hashPassword, verifyPassword } from './auth'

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

export async function getHoangDungSession(): Promise<HoangDungSessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null
  return verifyHoangDungSessionToken(token)
}

export const HOANGDUNG_COOKIE_NAME = COOKIE_NAME
