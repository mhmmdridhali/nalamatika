import 'server-only';
import ExcelJS from 'exceljs';
import type { ImportSheetRow } from '@/lib/content/import-spreadsheet';

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  if (val instanceof Date) return val.toISOString().slice(0, 10);

  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join('')
        .trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
  }

  return String(val).trim();
}

function readWorksheetRows(worksheet: ExcelJS.Worksheet | undefined): ImportSheetRow[] {
  if (!worksheet) return [];

  const headers: string[] = [];
  const headerRow = worksheet.getRow(1);
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = cellValueToString(cell.value).toLowerCase();
  });

  const rows: ImportSheetRow[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const data: Record<string, string> = {};
    let hasValue = false;

    for (let col = 1; col < headers.length; col++) {
      const key = headers[col];
      if (!key) continue;
      const val = cellValueToString(row.getCell(col).value);
      if (val) hasValue = true;
      data[key] = val;
    }

    if (hasValue) {
      rows.push({ rowNumber, data });
    }
  });

  return rows;
}

export async function readXlsxWorkbook(buffer: Uint8Array): Promise<{
  unitsRows: ImportSheetRow[];
  activitiesRows: ImportSheetRow[];
  questionsRows: ImportSheetRow[];
  foundSheets: string[];
}> {
  const workbook = new ExcelJS.Workbook();
  const nodeBuf = Buffer.from(buffer);
  await workbook.xlsx.load(nodeBuf as unknown as Parameters<typeof workbook.xlsx.load>[0]);

  const foundSheets = workbook.worksheets.map((ws) => ws.name);
  const findSheetByAliases = (aliases: string[]) =>
    workbook.worksheets.find((ws) => aliases.includes(ws.name.trim().toLowerCase()));

  return {
    unitsRows: readWorksheetRows(findSheetByAliases(['units', 'bab', 'daftar bab', 'unit'])),
    activitiesRows: readWorksheetRows(
      findSheetByAliases(['activities', 'aktivitas', 'materi', 'kegiatan']),
    ),
    questionsRows: readWorksheetRows(
      findSheetByAliases(['questions', 'soal', 'bank soal', 'pertanyaan']),
    ),
    foundSheets,
  };
}

export interface XlsxSheetInput {
  name: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
}

export async function writeXlsxWorkbook(sheets: XlsxSheetInput[]): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Nalamatika';
  workbook.created = new Date();

  for (const sheetSpec of sheets) {
    const ws = workbook.addWorksheet(sheetSpec.name);
    ws.addRow(sheetSpec.headers);
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true };

    for (const row of sheetSpec.rows) {
      const normalized = sheetSpec.headers.map((_, idx) => {
        const val = row[idx];
        return val === undefined ? null : val;
      });
      ws.addRow(normalized);
    }

    ws.columns.forEach((col, idx) => {
      const headerLen = sheetSpec.headers[idx]?.length ?? 12;
      col.width = Math.min(48, Math.max(14, headerLen + 4));
    });
  }

  const out = await workbook.xlsx.writeBuffer();
  return new Uint8Array(out as ArrayBuffer);
}
