import { NextRequest, NextResponse } from 'next/server'
import { getHoangDungSession } from '@/lib/hoangdungAuth'
import { fetchSepayBankAccounts } from '@/lib/sepay'

// Nhập SePay API Access token → gọi API SePay lấy tài khoản ngân hàng đã liên kết,
// trả về để client điền sẵn 4 field bank. KHÔNG lưu API key (chỉ dùng tạm ở đây).
// Dùng chung helper fetchSepayBankAccounts với hệ thống chính (src/lib/sepay.ts).
export async function POST(req: NextRequest) {
  const session = await getHoangDungSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => ({})) as { apiKey?: string }
  const apiKey = (body.apiKey || '').trim()
  if (!apiKey) return NextResponse.json({ error: 'Chưa nhập SePay API Access' }, { status: 400 })

  try {
    const accounts = await fetchSepayBankAccounts(apiKey)
    const [account] = accounts
    const warning = accounts.length > 1
      ? `Tài khoản SePay có ${accounts.length} ngân hàng đang liên kết — đã chọn tài khoản đầu tiên (${account.bankName} ${account.accountNo}), kiểm tra lại nếu không đúng.`
      : undefined
    return NextResponse.json({ ok: true, bank: account, warning })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Không kết nối được với SePay'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
