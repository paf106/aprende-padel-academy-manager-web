import { safeCsvCell } from '@/lib/core/csv'

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff)

/** Saves a text as a CSV file the way Spanish spreadsheets open it (byte-order mark first). */
export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([BYTE_ORDER_MARK + text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

/** Saves rows as a CSV: semicolons and quoted cells. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${safeCsvCell(cell).replaceAll('"', '""')}"`).join(';'))
    .join(String.fromCharCode(10))
  downloadText(name, csv)
}
