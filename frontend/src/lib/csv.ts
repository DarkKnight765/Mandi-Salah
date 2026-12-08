export type Cell = string | number | null
// every row of a table (not just the 15 shown) as a spreadsheet for an official's report. The BOM makes Excel read
// the Devanagari as UTF-8; a text cell that starts like a formula is quoted so a spreadsheet never runs it.
export function saveCsv(file: string, rows: Cell[][]) {
  const cell = (v: Cell) => {
    const s = v == null ? '' : typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')],
                                        { type: 'text/csv;charset=utf-8' }))
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
