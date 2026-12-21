// Áp dụng migration_20261221b_hoangdung_status.sql qua DIRECT_URL (endpoint không -pooler)
// — đúng quy trình bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261221b.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

const statements = [
  `ALTER TABLE webdrop.hoang_dung_invoices ADD COLUMN IF NOT EXISTS completed BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE webdrop.hoang_dung_invoice_items ALTER COLUMN target_quantity DROP NOT NULL`,
]

try {
  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql)
    console.log('OK:', sql.slice(0, 70) + '...')
  }
  // Xác minh
  const rows = await prisma.$queryRawUnsafe(
    `SELECT column_name, is_nullable FROM information_schema.columns
     WHERE table_schema='webdrop' AND table_name IN ('hoang_dung_invoices','hoang_dung_invoice_items')
       AND column_name IN ('completed','target_quantity') ORDER BY table_name, column_name`
  )
  console.log('Verify:', rows)
  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
