import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const importRecord = await prisma.import.findUnique({
      where: { id },
      include: {
        rows: {
          select: {
            id: true, sheetName: true, rowNumber: true, status: true,
            validationErrors: true, createdAt: true,
          },
          orderBy: [{ sheetName: 'asc' }, { rowNumber: 'asc' }],
        },
      },
    });
    if (!importRecord) {
      return NextResponse.json({ error: 'Importación no encontrada' }, { status: 404 });
    }

    const sheetBreakdown: Record<string, { total: number; valid: number; error: number; pending: number; exception: number }> = {};
    for (const row of importRecord.rows) {
      const sheet = row.sheetName || 'Sin hoja';
      if (!sheetBreakdown[sheet]) sheetBreakdown[sheet] = { total: 0, valid: 0, error: 0, pending: 0, exception: 0 };
      sheetBreakdown[sheet].total++;
      if (row.status === 'classified' || row.status === 'normalized' || row.status === 'consolidated' || row.status === 'consolidation_error' || row.status === 'reviewed') sheetBreakdown[sheet].valid++;
      else if (row.status === 'error') sheetBreakdown[sheet].error++;
      else if (row.status === 'pending') sheetBreakdown[sheet].pending++;
      else if (row.status === 'exception') sheetBreakdown[sheet].exception++;
    }

    return NextResponse.json({
      ...importRecord,
      sheetBreakdown: Object.entries(sheetBreakdown).map(([sheetName, counts]) => ({
        sheetName, ...counts,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al consultar importación' }, { status: 500 });
  }
}
