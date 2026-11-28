/**
 * Codec CSV murni (RFC-4180 + deteksi pemisah koma/titik-koma + BOM UTF-8) tanpa dependensi eksternal.
 */

function detectDelimiter(text: string): ',' | ';' {
  let inQuotes = false;
  let commaCount = 0;
  let semiCount = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      break;
    }
    if (!inQuotes) {
      if (ch === ',') commaCount++;
      else if (ch === ';') semiCount++;
    }
  }

  return semiCount > commaCount ? ';' : ',';
}

export function parseCsv(rawText: string): string[][] {
  const clean = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  if (!clean.trim()) return [];

  const delimiter = detectDelimiter(clean);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(currentCell);
      currentCell = '';
      continue;
    }

    if (ch === '\n') {
      currentRow.push(currentCell);
      if (currentRow.some((c) => c.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
      continue;
    }

    currentCell += ch;
  }

  currentRow.push(currentCell);
  if (currentRow.some((c) => c.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

export function csvRowsToObjects(
  rows: string[][],
): Array<{ rowNumber: number; data: Record<string, string> }> {
  if (rows.length < 2) return [];
  const headers = rows[0]!.map((h) => h.trim().toLowerCase());
  const out: Array<{ rowNumber: number; data: Record<string, string> }> = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]!;
    if (!row.some((cell) => cell.trim().length > 0)) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      obj[key] = (row[c] ?? '').trim();
    }
    out.push({ rowNumber: r + 1, data: obj });
  }

  return out;
}

function escapeCsvCell(raw: string): string {
  if (/[",\n\r;]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function serializeCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    const cells = headers.map((_, idx) => {
      const val = row[idx];
      if (val === null || val === undefined) return '';
      return escapeCsvCell(String(val));
    });
    lines.push(cells.join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
