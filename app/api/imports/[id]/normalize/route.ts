import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { normalizeRow } from '@/lib/normalizer';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const importRecord = await prisma.import.findUnique({
      where: { id },
      include: { rows: { where: { status: 'pending' } } },
    });
    if (!importRecord) {
      return NextResponse.json({ error: 'Importación no encontrada' }, { status: 404 });
    }

    let normalizedCount = 0;
    let errorCount = 0;
    const sheetCounts: Record<string, { total: number; ok: number; error: number }> = {};

    for (const row of importRecord.rows) {
      try {
        const raw = JSON.parse(row.rawPayload) as Record<string, string>;
        const normalized = normalizeRow(raw);

        const errors: string[] = [];
        if (!normalized.firstName) errors.push('Nombre vacío');
        if (!normalized.lastName) errors.push('Apellido vacío');
        if (!normalized.courseCode) errors.push('Curso inválido');

        const status = errors.length === 0 ? 'normalized' : 'error';

        await prisma.importRow.update({
          where: { id: row.id },
          data: {
            normalizedPayload: JSON.stringify(normalized),
            status,
            validationErrors: errors.length > 0 ? errors.join('; ') : null,
          },
        });

        const sheet = row.sheetName || 'Sin hoja';
        if (!sheetCounts[sheet]) sheetCounts[sheet] = { total: 0, ok: 0, error: 0 };
        sheetCounts[sheet].total++;
        if (status === 'normalized') { normalizedCount++; sheetCounts[sheet].ok++; }
        else { errorCount++; sheetCounts[sheet].error++; }
      } catch {
        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'error', validationErrors: 'Error al normalizar fila' },
        });
        errorCount++;
      }
    }

    const finalStatus = errorCount === 0 ? 'normalized' : 'normalized_with_errors';
    await prisma.import.update({
      where: { id },
      data: {
        status: finalStatus,
        validRows: normalizedCount,
        errorRows: errorCount,
      },
    });

    return NextResponse.json({
      status: finalStatus,
      normalizedRows: normalizedCount,
      errorRows: errorCount,
      sheetBreakdown: Object.entries(sheetCounts).map(([sheet, counts]) => ({
        sheetName: sheet, ...counts,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error en normalización' }, { status: 500 });
  }
}
