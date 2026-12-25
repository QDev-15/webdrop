// Áp dụng migration_20261225_hoangdung_alias.sql qua DIRECT_URL — đúng quy trình
// bắt buộc của DB này (xem CLAUDE.md mục Hạ tầng). Idempotent, an toàn chạy lại.
//   node prisma/apply_20261225.mjs
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) { console.error('Thiếu DIRECT_URL/DATABASE_URL trong .env'); process.exit(1) }

const prisma = new PrismaClient({ datasources: { db: { url } } })

// Bản sao tối thiểu của normalizeHoangDungAlias (src/lib/hoangdungValidation.ts) — script
// này chạy bằng node thuần (không qua TS/Next), không import được file .ts trực tiếp.
function slugify(input) {
  return input.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
}
function stripVietnameseDiacritics(input) {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
}
function normalizeAlias(raw) {
  const s = slugify(stripVietnameseDiacritics(raw.slice(0, 100))).slice(0, 50)
  return s.length >= 2 ? s : ''
}

try {
  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_admins ADD COLUMN IF NOT EXISTS alias TEXT`
  )

  // Backfill từng dòng (không SET alias = username thẳng) — chuẩn hóa qua normalizeAlias
  // rồi tự thêm hậu tố -2/-3... nếu trùng, giữ đúng bất biến "mọi alias đã chuẩn hóa" mà
  // phần còn lại của hệ thống (generateUniqueAlias, normalizeHoangDungAlias) đang dựa vào.
  const pending = await prisma.$queryRawUnsafe(
    `SELECT id, username FROM webdrop.hoang_dung_admins WHERE alias IS NULL ORDER BY id ASC`
  )
  const existingRows = await prisma.$queryRawUnsafe(
    `SELECT alias FROM webdrop.hoang_dung_admins WHERE alias IS NOT NULL`
  )
  const taken = new Set(existingRows.map((r) => r.alias.toLowerCase()))

  for (const admin of pending) {
    const base = normalizeAlias(admin.username) || `tenant-${admin.id}`
    let candidate = base
    let n = 1
    while (taken.has(candidate.toLowerCase())) {
      n++
      candidate = `${base}-${n}`
    }
    taken.add(candidate.toLowerCase())
    await prisma.$executeRawUnsafe(
      `UPDATE webdrop.hoang_dung_admins SET alias = $1 WHERE id = $2`, candidate, admin.id
    )
    console.log(`Backfill id=${admin.id} username=${admin.username} -> alias=${candidate}`)
  }

  await prisma.$executeRawUnsafe(
    `ALTER TABLE webdrop.hoang_dung_admins ALTER COLUMN alias SET NOT NULL`
  )
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hoang_dung_admins_alias_key') THEN
        ALTER TABLE webdrop.hoang_dung_admins ADD CONSTRAINT hoang_dung_admins_alias_key UNIQUE (alias);
      END IF;
    END $$;
  `)

  const check = await prisma.$queryRawUnsafe(
    `SELECT id, username, alias FROM webdrop.hoang_dung_admins ORDER BY id`
  )
  console.log('Toàn bộ tài khoản sau backfill:', check)

  console.log('✅ Migration applied.')
} catch (e) {
  console.error('❌ Lỗi:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
