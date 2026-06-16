import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import * as XLSX from 'xlsx';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }
    const imports = await prisma.import.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return NextResponse.json(imports);
  } catch (error) {
    return NextResponse.json({ error: 'Error al listar importaciones' }, { status: 500 });
  }
}

function isEmptyRow(row: Record<string, unknown>): boolean {
  return Object.values(row).every(v => v === undefined || v === null || String(v).trim() === '');
}

function getHeaderRowIndex(sheet: XLSX.WorkSheet): number {
  const ref = sheet['!ref'];
  if (!ref) return 0;
  const range = XLSX.utils.decode_range(ref);
  for (let r = range.s.r; r <= range.e.r; r++) {
    let row: Record<string, unknown> = {};
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr];
      if (cell && cell.t !== 'z') {
        const header = XLSX.utils.encode_col(c);
        row[header] = cell.v;
      }
    }
    const vals = Object.values(row).filter(v => v !== undefined && v !== null && String(v).trim() !== '');
    if (vals.length >= 2) return r + 1;
  }
  return range.s.r + 1;
}

export interface SheetSummary {
  sheetName: string;
  totalRows: number;
  validRows: number;
  emptyRows: number;
  status: string;
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const schoolId = formData.get('schoolId') as string;
    const createdBy = formData.get('createdBy') as string;
    const file = formData.get('file') as File | null;
    const sheetUrl = formData.get('sheetUrl') as string | null;

    if (!schoolId || !createdBy) {
      return NextResponse.json({ error: 'schoolId y createdBy requeridos' }, { status: 400 });
    }

    let sourceType: string;
    let sourceName: string;
    let workbook: XLSX.WorkBook;

    if (file) {
      sourceType = 'excel';
      sourceName = file.name;
      const buffer = Buffer.from(await file.arrayBuffer());
      workbook = XLSX.read(buffer, { type: 'buffer' });
    } else if (sheetUrl) {
      sourceType = 'google_sheets';
      sourceName = sheetUrl;
      return NextResponse.json({ error: 'Google Sheets requiere configuración de API key' }, { status: 501 });
    } else {
      return NextResponse.json({ error: 'Debe enviar file (Excel) o sheetUrl (Google Sheets)' }, { status: 400 });
    }

    const allRows: { sheetName: string; rowNumber: number; rawPayload: string }[] = [];
    const sheetSummaries: SheetSummary[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const headerRow = getHeaderRowIndex(sheet);
      const jsonData = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '', blankrows: false });

      if (jsonData.length === 0) {
        sheetSummaries.push({ sheetName, totalRows: 0, validRows: 0, emptyRows: 0, status: 'empty' });
        continue;
      }

      let headers: string[] = [];
      let dataStartIndex = 0;

      for (let i = 0; i < jsonData.length; i++) {
        const row = jsonData[i] as string[];
        const nonEmpty = row.filter(c => String(c).trim() !== '').length;
        if (nonEmpty >= 2 && !headers.length) {
          headers = row.map(h => String(h).trim());
          dataStartIndex = i + 1;
          break;
        }
      }

      if (!headers.length) {
        sheetSummaries.push({ sheetName, totalRows: 0, validRows: 0, emptyRows: 0, status: 'no_headers' });
        continue;
      }

      let validCount = 0;
      let emptyCount = 0;
      let localRowNum = 0;

      for (let i = dataStartIndex; i < jsonData.length; i++) {
        const rawCells = jsonData[i] as string[];
        if (!rawCells || rawCells.length === 0) { emptyCount++; continue; }

        const rowObj: Record<string, string> = {};
        let allEmpty = true;
        for (let c = 0; c < headers.length; c++) {
          const val = (rawCells[c] || '').toString().trim();
          rowObj[headers[c]] = val;
          if (val !== '') allEmpty = false;
        }

        if (allEmpty) { emptyCount++; continue; }

        localRowNum++;
        allRows.push({
          sheetName,
          rowNumber: localRowNum,
          rawPayload: JSON.stringify(rowObj),
        });
        validCount++;
      }

      sheetSummaries.push({
        sheetName,
        totalRows: validCount + emptyCount,
        validRows: validCount,
        emptyRows: emptyCount,
        status: validCount > 0 ? 'data' : 'empty',
      });
    }

    if (allRows.length === 0) {
      return NextResponse.json({ error: 'No se encontraron filas con datos en ninguna hoja' }, { status: 400 });
    }

    const importRecord = await prisma.import.create({
      data: {
        schoolId,
        createdBy,
        sourceType,
        sourceName,
        totalRows: allRows.length,
        status: 'uploaded',
      },
    });

    const dbRows = allRows.map(r => ({
      importId: importRecord.id,
      sheetName: r.sheetName,
      rowNumber: r.rowNumber,
      rawPayload: r.rawPayload,
      status: 'pending',
    }));

    await prisma.importRow.createMany({ data: dbRows });

    return NextResponse.json({
      id: importRecord.id,
      totalRows: allRows.length,
      sheetSummaries,
      status: 'uploaded',
      message: `Importación iniciada: ${allRows.length} filas de ${sheetSummaries.length} hoja(s)`,
    });
  } catch (error) {
    console.error('Error en importación:', error);
    return NextResponse.json({ error: 'Error al procesar importación' }, { status: 500 });
  }
}
