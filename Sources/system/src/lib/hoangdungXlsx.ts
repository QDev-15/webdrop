// ─────────────────────────────────────────────────────────────────────────────
// Bộ sinh file Excel (.xlsx) THUẦN — không phụ thuộc thư viện ngoài.
// Dùng cho tính năng "Xuất Excel" của trang quản lý hóa đơn Hoàng Dũng.
//
// Tạo ra file .xlsx THẬT (OOXML SpreadsheetML + ZIP tự đóng gói) nên Excel/
// Google Sheets/LibreOffice mở sạch, KHÔNG hiện cảnh báo "định dạng không khớp"
// như cách xuất HTML-table .xls. Dùng inline string (không cần sharedStrings).
//
// Chỉ gọi trong event handler phía client (dùng Blob/URL/document).
// ─────────────────────────────────────────────────────────────────────────────

export type XlsxCell = string | number | null | undefined

export interface XlsxOptions {
  /** Chỉ số (0-based) các dòng cần in đậm — thường là dòng tiêu đề và dòng tổng. */
  boldRows?: number[]
  /** Bọc vùng dữ liệu thành Excel Table (viền, header tô màu, sọc xen kẽ, filter). */
  asTable?: boolean
  /** Số dòng cuối là dòng tổng/chú thích — KHÔNG nằm trong Table (mặc định 0). */
  footerRows?: number
}

// ─── CRC-32 (bảng tính nhanh) cho entry ZIP ───
const CRC_TABLE: number[] = (() => {
  const t: number[] = new Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function colLetter(index: number): string {
  // 0 -> A, 25 -> Z, 26 -> AA ...
  let n = index
  let out = ''
  do {
    out = String.fromCharCode(65 + (n % 26)) + out
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return out
}

function isNumericCell(v: XlsxCell): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

// ─── Sinh XML cho 1 worksheet ───
function buildSheetXml(rows: XlsxCell[][], boldRows: Set<number>, tablePartsXml: string): string {
  // Tính độ rộng cột tự động (theo số ký tự dài nhất trong cột).
  const colCount = rows.reduce((m, r) => Math.max(m, r.length), 0)
  const widths: number[] = new Array(colCount).fill(8)
  for (const row of rows) {
    for (let c = 0; c < row.length; c++) {
      const v = row[c]
      const len = v === null || v === undefined ? 0 : String(v).length
      if (len + 2 > widths[c]) widths[c] = Math.min(len + 2, 60)
    }
  }
  const cols = colCount
    ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    : ''

  const body = rows
    .map((row, r) => {
      const style = boldRows.has(r) ? ' s="1"' : ''
      const cells = row
        .map((v, c) => {
          if (v === null || v === undefined || v === '') return ''
          const ref = `${colLetter(c)}${r + 1}`
          if (isNumericCell(v)) return `<c r="${ref}"${style}><v>${v}</v></c>`
          return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(v))}</t></is></c>`
        })
        .join('')
      return `<row r="${r + 1}">${cells}</row>`
    })
    .join('')

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    cols +
    `<sheetData>${body}</sheetData>` +
    tablePartsXml +
    `</worksheet>`
  )
}

// ─── Định nghĩa Excel Table (ListObject) cho vùng dữ liệu ───
function buildTableXml(columnNames: string[], ref: string): string {
  const cols = columnNames
    .map((n, i) => `<tableColumn id="${i + 1}" name="${escapeXml(n)}"/>`)
    .join('')
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="Table1" displayName="Table1" ref="${ref}" totalsRowShown="0">` +
    `<autoFilter ref="${ref}"/>` +
    `<tableColumns count="${columnNames.length}">${cols}</tableColumns>` +
    `<tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/>` +
    `</table>`
  )
}

function sanitizeSheetName(name: string): string {
  // Excel: tối đa 31 ký tự, không chứa : \ / ? * [ ]
  const cleaned = name.replace(/[:\\/?*[\]]/g, ' ').trim() || 'Sheet1'
  return cleaned.slice(0, 31)
}

// ─── Đóng gói ZIP (stored / no-compression) các part OOXML ───
interface ZipEntry {
  name: string
  data: Uint8Array
}

function zip(entries: ZipEntry[]): Uint8Array {
  const chunks: number[] = []
  const central: number[] = []
  const pushU16 = (arr: number[], v: number) => arr.push(v & 0xff, (v >>> 8) & 0xff)
  const pushU32 = (arr: number[], v: number) =>
    arr.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff)
  const pushBytes = (arr: number[], b: Uint8Array) => {
    for (let i = 0; i < b.length; i++) arr.push(b[i])
  }

  const enc = new TextEncoder()
  for (const e of entries) {
    const nameBytes = enc.encode(e.name)
    const crc = crc32(e.data)
    const size = e.data.length
    const offset = chunks.length

    // Local file header
    pushU32(chunks, 0x04034b50)
    pushU16(chunks, 20) // version needed
    pushU16(chunks, 0) // flags
    pushU16(chunks, 0) // method: stored
    pushU16(chunks, 0) // mod time
    pushU16(chunks, 0) // mod date
    pushU32(chunks, crc)
    pushU32(chunks, size) // compressed size
    pushU32(chunks, size) // uncompressed size
    pushU16(chunks, nameBytes.length)
    pushU16(chunks, 0) // extra len
    pushBytes(chunks, nameBytes)
    pushBytes(chunks, e.data)

    // Central directory record
    pushU32(central, 0x02014b50)
    pushU16(central, 20) // version made by
    pushU16(central, 20) // version needed
    pushU16(central, 0) // flags
    pushU16(central, 0) // method
    pushU16(central, 0) // mod time
    pushU16(central, 0) // mod date
    pushU32(central, crc)
    pushU32(central, size)
    pushU32(central, size)
    pushU16(central, nameBytes.length)
    pushU16(central, 0) // extra len
    pushU16(central, 0) // comment len
    pushU16(central, 0) // disk start
    pushU16(central, 0) // internal attrs
    pushU32(central, 0) // external attrs
    pushU32(central, offset)
    pushBytes(central, nameBytes)
  }

  const centralOffset = chunks.length
  const centralSize = central.length
  for (let i = 0; i < central.length; i++) chunks.push(central[i])

  // End of central directory
  pushU32(chunks, 0x06054b50)
  pushU16(chunks, 0) // disk num
  pushU16(chunks, 0) // disk with central dir
  pushU16(chunks, entries.length)
  pushU16(chunks, entries.length)
  pushU32(chunks, centralSize)
  pushU32(chunks, centralOffset)
  pushU16(chunks, 0) // comment len

  return Uint8Array.from(chunks)
}

const STYLES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="2">` +
  `<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>` +
  `</fonts>` +
  `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="2">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
  `</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`

/** Tạo nội dung file .xlsx (1 sheet) dưới dạng Uint8Array. */
export function buildXlsx(sheetName: string, rows: XlsxCell[][], opts: XlsxOptions = {}): Uint8Array {
  const enc = new TextEncoder()
  const name = sanitizeSheetName(sheetName)
  const boldRows = new Set(opts.boldRows ?? [])

  // ─── Chuẩn bị Excel Table (nếu bật) ───
  const header = rows[0] ?? []
  const colCount = header.length
  const colNames = header.map((h) => (h === null || h === undefined ? '' : String(h)))
  const footerRows = opts.footerRows ?? 0
  const lastTableRow = rows.length - footerRows // dòng cuối (1-based) nằm trong Table
  const dataRows = lastTableRow - 1 // trừ dòng header
  const headersUnique =
    colNames.length > 0 &&
    colNames.every((n) => n.trim() !== '') &&
    new Set(colNames.map((n) => n.toLowerCase())).size === colNames.length
  // Excel yêu cầu tên cột duy nhất, không rỗng, và Table phải có ≥1 dòng dữ liệu.
  const asTable = !!opts.asTable && headersUnique && dataRows >= 1

  let tablePartsXml = ''
  let tableOverride = ''
  const extraEntries: ZipEntry[] = []
  if (asTable) {
    const ref = `A1:${colLetter(colCount - 1)}${lastTableRow}`
    extraEntries.push({ name: 'xl/tables/table1.xml', data: enc.encode(buildTableXml(colNames, ref)) })
    extraEntries.push({
      name: 'xl/worksheets/_rels/sheet1.xml.rels',
      data: enc.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>` +
          `</Relationships>`,
      ),
    })
    tablePartsXml = `<tableParts count="1"><tablePart r:id="rId1"/></tableParts>`
    tableOverride = `<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>`
  }

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    tableOverride +
    `</Types>`

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`

  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${escapeXml(name)}" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`

  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`

  const sheet = buildSheetXml(rows, boldRows, tablePartsXml)

  return zip([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rootRels) },
    { name: 'xl/workbook.xml', data: enc.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(workbookRels) },
    { name: 'xl/styles.xml', data: enc.encode(STYLES_XML) },
    { name: 'xl/worksheets/sheet1.xml', data: enc.encode(sheet) },
    ...extraEntries,
  ])
}

/** Sinh và tải xuống file .xlsx trên trình duyệt. */
export function downloadXlsx(filename: string, sheetName: string, rows: XlsxCell[][], opts?: XlsxOptions): void {
  const bytes = buildXlsx(sheetName, rows, opts)
  // Copy sang ArrayBuffer "sạch" để Blob nhận đúng kiểu BlobPart.
  const ab = new ArrayBuffer(bytes.length)
  new Uint8Array(ab).set(bytes)
  const blob = new Blob([ab], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Làm sạch chuỗi để đặt tên file (bỏ ký tự không hợp lệ trên Windows). */
export function safeFileName(s: string): string {
  return s.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'export'
}
