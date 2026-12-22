// ─────────────────────────────────────────────────────────────────────────────
// In trực tiếp (không phụ thuộc thư viện) cho trang Hoàng Dũng.
// Dựng 1 iframe ẩn chứa HTML sạch rồi gọi print() — KHÔNG mở pop-up nên không bị
// trình duyệt chặn, và không in kèm giao diện ứng dụng (chỉ in đúng bảng đơn).
// Chỉ gọi trong event handler phía client.
// ─────────────────────────────────────────────────────────────────────────────

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const PRINT_CSS = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'DM Sans', system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    color: #1a1917; margin: 0; padding: 0; font-size: 12px;
  }
  h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
  .meta { text-align: center; color: #6b6760; margin: 0 0 4px; font-size: 12px; }
  .meta strong { color: #1a1917; }
  .printed-at { text-align: right; color: #a09d97; font-size: 10px; margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #999; padding: 5px 7px; vertical-align: top; }
  thead th { background: #f0ede8; font-weight: 600; text-align: center; }
  tfoot td { background: #f7f5f1; font-weight: 600; }
  .num { text-align: right; white-space: nowrap; }
  .ctr { text-align: center; }
  .muted { color: #6b6760; }
  .strike { text-decoration: line-through; color: #a09d97; }
  .sub { font-size: 10px; color: #6b6760; margin-top: 1px; }
  .c-stt { width: 32px; }
  .c-pay { width: 52px; }
  .c-note { width: 32%; }
  tr { page-break-inside: avoid; }
`

/**
 * In một tài liệu HTML sạch qua iframe ẩn.
 * @param title  tiêu đề tab in
 * @param bodyHtml  nội dung HTML phần thân (tiêu đề + bảng…)
 */
export function printHtml(title: string, bodyHtml: string): void {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.style.visibility = 'hidden'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc) {
    iframe.remove()
    alert('Không khởi tạo được cửa sổ in. Vui lòng thử lại.')
    return
  }

  const html =
    `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8">` +
    `<title>${escapeHtml(title)}</title>` +
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap">` +
    `<style>${PRINT_CSS}</style></head><body>${bodyHtml}</body></html>`

  doc.open()
  doc.write(html)
  doc.close()

  const win = iframe.contentWindow
  let done = false
  const cleanup = () => {
    if (done) return
    done = true
    setTimeout(() => iframe.remove(), 300)
  }
  if (win) win.onafterprint = cleanup

  // Chờ layout/font ổn định rồi in; luôn dọn iframe sau cùng để tránh rác DOM.
  setTimeout(() => {
    try {
      win?.focus()
      win?.print()
    } catch {
      /* bỏ qua */
    }
    setTimeout(cleanup, 60000)
  }, 350)
}

/** Dựng HTML 1 bảng in sẵn style. Mỗi ô là chuỗi HTML đã được chuẩn bị (nhớ escape trước). */
export function buildTableHtml(
  headers: { label: string; className?: string }[],
  bodyRows: { cells: { html: string; className?: string }[]; className?: string }[],
  footRows?: { cells: { html: string; className?: string }[] }[],
): string {
  const thead =
    `<thead><tr>` +
    headers.map((h) => `<th${h.className ? ` class="${h.className}"` : ''}>${h.label}</th>`).join('') +
    `</tr></thead>`
  const tbody =
    `<tbody>` +
    bodyRows
      .map(
        (r) =>
          `<tr${r.className ? ` class="${r.className}"` : ''}>` +
          r.cells.map((c) => `<td${c.className ? ` class="${c.className}"` : ''}>${c.html}</td>`).join('') +
          `</tr>`,
      )
      .join('') +
    `</tbody>`
  const tfoot = footRows?.length
    ? `<tfoot>` +
      footRows
        .map(
          (r) =>
            `<tr>` +
            r.cells.map((c) => `<td${c.className ? ` class="${c.className}"` : ''}>${c.html}</td>`).join('') +
            `</tr>`,
        )
        .join('') +
      `</tfoot>`
    : ''
  return `<table>${thead}${tbody}${tfoot}</table>`
}
