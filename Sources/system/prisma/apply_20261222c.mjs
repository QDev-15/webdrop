// Áp dụng migration_20261222c_hoangdung_cancelled.sql qua DIRECT_URL — đúng quy trình
// bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261222c.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

try {
  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_orders ADD COLUMN IF NOT EXISTS cancelled BOOLEAN NOT NULL DEFAULT false`
  )
  const rows = await prisma.$queryRawUnsafe(
    `SELECT column_name, data_type, column_default, is_nullable
       FROM information_schema.columns
      WHERE table_schema='webdrop' AND table_name='hoang_dung_orders' AND column_name='cancelled'`
  )
  console.log('Cột cancelled:', rows)
  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
