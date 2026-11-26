/** A text that starts like a formula would run in Excel or Sheets: a leading apostrophe makes it plain text. */
export function safeCsvCell(cell: string | number): string {
  const text = String(cell)
  const formula = /^[=+@\t\r]/.test(text) || (text.startsWith('-') && !/^-[\d.,]+/.test(text))
  return formula ? `'${text}` : text
}
