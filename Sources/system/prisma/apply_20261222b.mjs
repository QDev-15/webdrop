// Áp dụng migration_20261222b_hoangdung_multi_order.sql qua DIRECT_URL — đúng quy trình
// bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261222b.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

try {
  await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS webdrop.hoang_dung_orders_invoice_phone_key`)
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS hoang_dung_orders_invoice_phone_idx ON webdrop.hoang_dung_orders (invoice_id, phone)`
  )
  const rows = await prisma.$queryRawUnsafe(
    `SELECT indexname FROM pg_indexes WHERE schemaname='webdrop' AND tablename='hoang_dung_orders' ORDER BY indexname`
  )
  console.log('Index còn lại:', rows)
  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
