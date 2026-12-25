// Áp dụng migration_20261224_hoangdung_multitenant.sql qua DIRECT_URL — đúng quy trình
// bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261224.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

try {
  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true`
  )
  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS sepay_api_key TEXT`
  )
  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_invoices ADD COLUMN IF NOT EXISTS owner_id INTEGER`
  )
  const backfilled = await prisma.$executeRawUnsafe(
    `UPDATE webdrop.hoang_dung_invoices SET owner_id = 1 WHERE owner_id IS NULL`
  )
  console.log('Backfill owner_id=1:', backfilled, 'dòng')
  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_invoices ALTER COLUMN owner_id SET NOT NULL`
  )
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hoang_dung_invoices_owner_id_fkey') THEN
        ALTER TABLE webdrop.hoang_dung_invoices
          ADD CONSTRAINT hoang_dung_invoices_owner_id_fkey
          FOREIGN KEY (owner_id) REFERENCES webdrop.hoang_dung_admins(id);
      END IF;
    END $$;
  `)
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS hoang_dung_invoices_owner_id_idx ON webdrop.hoang_dung_invoices(owner_id)`
  )

  const adminCols = await prisma.$queryRawUnsafe(
    `SELECT column_name, data_type, column_default, is_nullable
       FROM information_schema.columns
      WHERE table_schema='webdrop' AND table_name='hoang_dung_admins' AND column_name IN ('active','sepay_api_key')`
  )
  console.log('Cột hoang_dung_admins mới:', adminCols)

  const invoiceCols = await prisma.$queryRawUnsafe(
    `SELECT column_name, data_type, is_nullable
       FROM information_schema.columns
      WHERE table_schema='webdrop' AND table_name='hoang_dung_invoices' AND column_name='owner_id'`
  )
  console.log('Cột hoang_dung_invoices.owner_id:', invoiceCols)

  const check = await prisma.$queryRawUnsafe(
    `SELECT id, owner_id FROM webdrop.hoang_dung_invoices ORDER BY id`
  )
  console.log('Toàn bộ invoice sau backfill:', check)

  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
