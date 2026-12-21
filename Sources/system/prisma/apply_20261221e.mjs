// Áp dụng migration_20261221e_hoangdung_order_phone.sql qua DIRECT_URL — đúng quy trình
// bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261221e.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

const statements = [
  `ALTER TABLE webdrop.hoang_dung_orders ADD COLUMN IF NOT EXISTS phone TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS hoang_dung_orders_invoice_phone_key
     ON webdrop.hoang_dung_orders (invoice_id, phone) WHERE phone IS NOT NULL`,
]

try {
  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql)
    console.log('OK:', sql.replace(/\s+/g, ' ').slice(0, 70) + '...')
  }
  const rows = await prisma.$queryRawUnsafe(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='webdrop' AND table_name='hoang_dung_orders' AND column_name='phone'`
  )
  const idx = await prisma.$queryRawUnsafe(
    `SELECT indexname FROM pg_indexes WHERE schemaname='webdrop' AND indexname='hoang_dung_orders_invoice_phone_key'`
  )
  console.log('Verify column:', rows, '| index:', idx)
  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
