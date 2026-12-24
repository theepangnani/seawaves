/**
 * Spreadsheet programs run a cell that starts with = + - or @ as a formula, and a parent types these values.
 * Leading whitespace is included because some programs trim it first.
 */
const FORMULA = /^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/;

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value);
  const safe = FORMULA.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** One CSV line (RFC 4180): every cell quoted, formulas made harmless, CRLF at the end. */
export function csvRow(cells: readonly (string | number | null | undefined)[]): string {
  return `${cells.map(csvCell).join(',')}\r\n`;
}

/** Tells Excel the file is UTF-8, so accented names survive. */
export const CSV_BOM = '\uFEFF';
