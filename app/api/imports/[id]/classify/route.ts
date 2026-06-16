import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { classifyRecords } from '@/lib/classifier';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const importRecord = await prisma.import.findUnique({
      where: { id },
      include: { rows: { where: { status: 'normalized' } } },
    });
    if (!importRecord) {
      return NextResponse.json({ error: 'Importación no encontrada' }, { status: 404 });
    }

    let classifiedCount = 0;
    let exceptionCount = 0;
    const sheetCounts: Record<string, { total: number; classified: number; exception: number }> = {};

    for (const row of importRecord.rows) {
      try {
        const normalized = JSON.parse(row.normalizedPayload!);
        const classification = classifyRecords(normalized.originalReason, normalized.actionsRaw);

        const status = classification.requiresReview ? 'exception' : 'classified';

        await prisma.importRow.update({
          where: { id: row.id },
          data: {
            status,
            normalizedPayload: JSON.stringify({
              ...normalized,
              classification,
            }),
            validationErrors: classification.requiresReview
              ? `Confianza baja (${classification.overallConfidence}). Revisión manual requerida.`
              : null,
          },
        });

        const sheet = row.sheetName || 'Sin hoja';
        if (!sheetCounts[sheet]) sheetCounts[sheet] = { total: 0, classified: 0, exception: 0 };
        sheetCounts[sheet].total++;

        if (status === 'classified') { classifiedCount++; sheetCounts[sheet].classified++; }
        else { exceptionCount++; sheetCounts[sheet].exception++; }
      } catch {
        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'error', validationErrors: 'Error al clasificar fila' },
        });
        exceptionCount++;
      }
    }

    const finalStatus = exceptionCount === 0 ? 'classified' : 'classified_with_exceptions';
    await prisma.import.update({
      where: { id },
      data: { status: finalStatus },
    });

    return NextResponse.json({
      status: finalStatus,
      classifiedRows: classifiedCount,
      exceptionRows: exceptionCount,
      sheetBreakdown: Object.entries(sheetCounts).map(([sheet, counts]) => ({
        sheetName: sheet, ...counts,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error en clasificación' }, { status: 500 });
  }
}
