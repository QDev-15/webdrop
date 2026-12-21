import { NextResponse } from 'next/server'
import { HOANGDUNG_COOKIE_NAME } from '@/lib/hoangdungAuth'

export async function POST() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set({
    name: HOANGDUNG_COOKIE_NAME,
    value: '',
    path: '/',
    maxAge: 0,
  })
  return res
}
