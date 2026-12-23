import * as ExcelJS from 'exceljs';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF1D4ED8' } },
  left: { style: 'thin', color: { argb: 'FF1D4ED8' } },
  bottom: { style: 'thin', color: { argb: 'FF1D4ED8' } },
  right: { style: 'thin', color: { argb: 'FF1D4ED8' } },
};

export async function rowsToExcelBuffer(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName.slice(0, 31), {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const headerRow = worksheet.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF2563EB' },
    };
    cell.font = {
      bold: true,
      color: { argb: 'FFFFFFFF' },
      size: 11,
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = HEADER_BORDER;
  });

  for (const rowData of rows) {
    const normalized = headers.map((_, idx) => {
      const val = rowData[idx];
      if (val === null || val === undefined) return '';
      return val;
    });
    const row = worksheet.addRow(normalized);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.alignment = { vertical: 'middle' };
      cell.border = THIN_BORDER;
    });
  }

  headers.forEach((header, colIdx) => {
    let maxLen = header.length;
    for (const row of rows) {
      const val = row[colIdx];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    const col = worksheet.getColumn(colIdx + 1);
    col.width = Math.min(44, Math.max(14, maxLen + 4));
  });

  if (headers.length > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}

function parseCsvTextRows(csvContent: string): string[][] {
  const rawLines = csvContent
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return rawLines.map((line) =>
    line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
  );
}

export async function parseSpreadsheetRows(input: {
  file_base64?: string;
  csv_content?: string;
}): Promise<string[][]> {
  if (input.file_base64?.trim()) {
    const buffer = Buffer.from(input.file_base64, 'base64');
    const isZipXlsx = buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;

    if (isZipXlsx) {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
      const sheet = workbook.worksheets[0];
      if (!sheet) return [];

      const rows: string[][] = [];
      let colCount = 0;
      sheet.eachRow({ includeEmpty: false }, (row) => {
        if (row.number === 1) {
          colCount = row.cellCount;
        }
        const width = Math.max(colCount, row.cellCount);
        const cells: string[] = [];
        for (let c = 1; c <= width; c++) {
          const cell = row.getCell(c);
          const rawVal = cell.value;
          if (rawVal instanceof Date) {
            cells.push(rawVal.toISOString().slice(0, 10));
          } else {
            cells.push((cell.text ?? '').trim());
          }
        }
        if (cells.some((c) => c.length > 0)) {
          rows.push(cells);
        }
      });
      return rows;
    }

    return parseCsvTextRows(buffer.toString('utf8'));
  }

  return parseCsvTextRows(input.csv_content ?? '');
}
