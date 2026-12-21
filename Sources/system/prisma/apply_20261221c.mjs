// Áp dụng migration_20261221c_hoangdung_profile.sql qua DIRECT_URL — đúng quy trình
// bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261221c.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

const statements = [
  `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS avatar_url TEXT`,
  `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_bank_name TEXT`,
  `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_bank_code TEXT`,
  `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_account_no TEXT`,
  `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_account_name TEXT`,
]

try {
  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql)
    console.log('OK:', sql.slice(0, 70) + '...')
  }
  const rows = await prisma.$queryRawUnsafe(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='webdrop' AND table_name='hoang_dung_admins'
       AND column_name IN ('avatar_url','sepay_bank_name','sepay_bank_code','sepay_account_no','sepay_account_name')
     ORDER BY column_name`
  )
  console.log('Verify:', rows)
  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
