import Papa from 'papaparse'

export interface CsvColumn<T> {
  header: string
  value: (row: T) => string | number | boolean | null | undefined
}

/** Evita injeção de fórmulas ao abrir o CSV no Excel/Sheets. */
function sanitizeCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function escapeCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  const s = sanitizeCell(String(value))
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const header = columns.map((c) => escapeCell(c.header)).join(',')
  const lines = rows.map((r) => columns.map((c) => escapeCell(c.value(r))).join(','))
  // BOM para o Excel reconhecer UTF-8 (acentos)
  return '﻿' + [header, ...lines].join('\r\n') + '\r\n'
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[]; errors: string[] } {
  const clean = text.replace(/^﻿/, '')
  const result = Papa.parse<Record<string, string>>(clean, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (v) => v.trim(),
  })
  const errors = result.errors.map((e) => `Linha ${(e.row ?? 0) + 2}: ${e.message}`)
  return { headers: result.meta.fields ?? [], rows: result.data, errors }
}
