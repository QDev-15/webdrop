import { prisma } from '@/lib/prisma'

export interface HoangDungPublicInvoiceData {
  publicSlug: string
  title: string
  completed: boolean
  items: { id: number; name: string; unitPrice: number; unit: string }[]
  ownerAvatarUrl: string | null
  bank: { bankName: string; bankCode: string; accountNo: string; accountName: string } | null
}

// Dùng riêng cho trang "danh sách chung" (/hoangdung/[slug]/danh-sach) — gộp đúng 1 query
// mọi field public cần thiết (items, avatar + bank của CHỦ hóa đơn) để tránh lặp lại logic
// đã có sẵn trong app/hoangdung/[slug]/page.tsx (không đụng tới file đó để không ảnh hưởng
// route đang chạy ổn định).
export async function getHoangDungPublicInvoiceData(slug: string): Promise<HoangDungPublicInvoiceData | null> {
  const invoice = await prisma.hoangDungInvoice.findUnique({
    where: { publicSlug: slug },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      owner: {
        select: {
          avatarUrl: true,
          sepayBankName: true,
          sepayBankCode: true,
          sepayAccountNo: true,
          sepayAccountName: true,
        },
      },
    },
  })
  if (!invoice) return null

  const { owner } = invoice
  const bank = owner.sepayBankName && owner.sepayBankCode && owner.sepayAccountNo && owner.sepayAccountName
    ? { bankName: owner.sepayBankName, bankCode: owner.sepayBankCode, accountNo: owner.sepayAccountNo, accountName: owner.sepayAccountName }
    : null

  return {
    publicSlug: invoice.publicSlug,
    title: invoice.title,
    completed: invoice.completed,
    items: invoice.items.map((it) => ({ id: it.id, name: it.name, unitPrice: it.unitPrice, unit: it.unit })),
    ownerAvatarUrl: owner.avatarUrl && /^https?:\/\//.test(owner.avatarUrl) ? owner.avatarUrl : null,
    bank,
  }
}
