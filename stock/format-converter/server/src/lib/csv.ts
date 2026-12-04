// CSV injection guard: a cell whose text starts with = + - @ (optionally after
// spaces) can be executed as a formula when the CSV is opened in a spreadsheet
// app, so such cells are prefixed with a single quote.
export function sanitizeCsvValue(value: string | number): string {
  const text = String(value);
  return /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
}

export function csvCell(value: string | number): string {
  return `"${sanitizeCsvValue(value).replaceAll('"', '""')}"`;
}

// Build a complete CSV document: a UTF-8 BOM and CRLF line endings so the
// file opens correctly in Japanese spreadsheet apps.
export function buildCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((row) => row.map((cell) => csvCell(cell)).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
