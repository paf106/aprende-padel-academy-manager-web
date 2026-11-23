/** A text that starts like a formula would run in Excel or Sheets: a leading apostrophe makes it plain text. */
export function safeCsvCell(cell: string | number): string {
  const text = String(cell)
  const formula = /^[=+@\t\r]/.test(text) || (text.startsWith('-') && !/^-[\d.,]+/.test(text))
  return formula ? `'${text}` : text
}

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff)

/** Saves rows as a CSV the way Spanish spreadsheets open it: semicolons, quoted cells, a byte-order mark. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${safeCsvCell(cell).replaceAll('"', '""')}"`).join(';'))
    .join(String.fromCharCode(10))
  const url = URL.createObjectURL(new Blob([BYTE_ORDER_MARK + csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}
