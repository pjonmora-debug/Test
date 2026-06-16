import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    console.log('[reprocess] Iniciando reprocesamiento para importación:', id);

    const importRecord = await prisma.import.findUnique({
      where: { id },
      include: { rows: { where: { status: 'reviewed' } } },
    });
    if (!importRecord) {
      return NextResponse.json({ error: 'Importación no encontrada' }, { status: 404 });
    }

    if (importRecord.rows.length === 0) {
      return NextResponse.json({
        message: 'No hay filas revisadas pendientes de reprocesar',
        processed: 0,
      });
    }

    let processed = 0;
    let skipped = 0;
    let errors = 0;
    const results: { rowNumber: number; studentName: string; result: string }[] = [];

    const schoolId = importRecord.schoolId;

    for (const row of importRecord.rows) {
      try {
        if (!row.normalizedPayload) {
          skipped++;
          results.push({ rowNumber: row.rowNumber, studentName: '?', result: 'saltado: sin normalizedPayload' });
          continue;
        }

        const existingCase = await prisma.case.findUnique({ where: { importRowId: row.id } });
        if (existingCase) {
          await prisma.importRow.update({
            where: { id: row.id },
            data: { status: 'consolidated', manualOverride: true },
          });
          skipped++;
          results.push({ rowNumber: row.rowNumber, studentName: '?', result: 'saltado: ya consolidado (caso ' + existingCase.id + ')' });
          continue;
        }

        const payload = JSON.parse(row.normalizedPayload);
        const classification = payload.classification || null;
        const manualReview = payload.manualReview || null;

        const studentName = payload.studentName || '';
        const firstName = payload.firstName || studentName.split(' ')[0] || 'Sin nombre';
        const lastName = payload.lastName || studentName.split(' ').slice(1).join(' ') || '';
        const courseCode = payload.courseCode || 'S/C';
        const cycle = payload.cycle || null;
        const priorityLevel = manualReview?.priorityLevel || payload.priorityLevel || 'MEDIA';
        const intakeChannel = payload.intakeChannel || 'espontaneo';
        const originalReason = payload.originalReason || '';
        const actionsRaw = payload.actionsRaw || '';

        const normalizedReason = manualReview?.reasonLabel || classification?.reasons?.[0]?.label || null;

        let openedAt: Date;
        if (payload.date && payload.date !== 'Invalid Date') {
          openedAt = new Date(payload.date);
        } else {
          openedAt = row.createdAt;
        }
        if (isNaN(openedAt.getTime())) openedAt = row.createdAt;

        let student = await prisma.student.findFirst({
          where: { schoolId, firstName, lastName, courseCode },
        });

        if (!student) {
          student = await prisma.student.create({
            data: { schoolId, firstName, lastName, courseCode, cycle },
          });
        }

        const caseRecord = await prisma.case.create({
          data: {
            schoolId,
            studentId: student.id,
            importRowId: row.id,
            openedAt,
            intakeChannel,
            originalReason,
            normalizedReason,
            priorityLevel,
            caseStatus: 'active',
            narrativeSnapshot: JSON.stringify({ classification, manualReview }),
          },
        });

        const actionLabels = manualReview?.actionLabels || classification?.actions?.map((a: any) => a.label) || [];
        const actionCodes = manualReview?.actionCodes || classification?.actions?.map((a: any) => a.code) || [];
        const protocolLabels = manualReview?.protocolLabels || classification?.protocols?.map((a: any) => a.label) || [];
        const protocolCodes = manualReview?.protocolCodes || classification?.protocols?.map((a: any) => a.code) || [];

        if (actionCodes.length > 0) {
          for (let i = 0; i < actionCodes.length; i++) {
            await prisma.action.create({
              data: {
                caseId: caseRecord.id,
                actionDate: openedAt,
                actionType: actionCodes[i],
                actionSummary: actionLabels[i] || actionCodes[i],
                actorRole: manualReview ? 'humano' : 'sistema',
                outcome: manualReview ? 'corregido_manual' : 'registrado',
              },
            });
          }
        } else if (actionsRaw && actionsRaw.trim()) {
          await prisma.action.create({
            data: {
              caseId: caseRecord.id,
              actionDate: openedAt,
              actionType: 'REGISTRO_GENERAL',
              actionSummary: actionsRaw.substring(0, 500),
              actorRole: manualReview ? 'humano' : 'sistema',
              outcome: manualReview ? 'corregido_manual' : 'pendiente',
            },
          });
        }

        if (protocolCodes.length > 0) {
          for (let i = 0; i < protocolCodes.length; i++) {
            await prisma.protocol.create({
              data: {
                caseId: caseRecord.id,
                protocolType: protocolCodes[i],
                triggerReason: manualReview
                  ? `Revisión manual: ${protocolLabels[i] || protocolCodes[i]}`
                  : `Clasificación automática: ${protocolLabels[i] || protocolCodes[i]}`,
                activatedAt: openedAt,
                protocolStatus: 'active',
              },
            });
          }
        }

        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'consolidated', manualOverride: true },
        });

        processed++;
        results.push({ rowNumber: row.rowNumber, studentName, result: 'consolidado (revisión manual)' });
      } catch (err) {
        errors++;
        const studentName = row.normalizedPayload ? (JSON.parse(row.normalizedPayload).studentName || '?') : '?';
        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'consolidation_error', validationErrors: String(err) },
        }).catch(() => {});
        results.push({ rowNumber: row.rowNumber, studentName, result: 'error: ' + String(err).substring(0, 100) });
      }
    }

    const importRows = await prisma.importRow.findMany({
      where: { importId: id, status: { in: ['consolidated', 'consolidation_error'] } },
    });
    const allConsolidated = importRows.every(r => r.status === 'consolidated');

    await prisma.import.update({
      where: { id },
      data: {
        status: allConsolidated ? 'consolidated' : errors > 0 ? 'consolidated_with_errors' : 'classified_with_exceptions',
        validRows: importRows.filter(r => r.status === 'consolidated').length,
        errorRows: importRows.filter(r => r.status !== 'consolidated').length,
      },
    });

    return NextResponse.json({
      message: `Reprocesadas: ${processed}, saltadas: ${skipped}, errores: ${errors}`,
      totalRows: importRecord.rows.length,
      processed,
      skipped,
      errors,
      results,
    });
  } catch (error) {
    console.error('Error en reprocesamiento:', error);
    return NextResponse.json({ error: 'Error al reprocesar excepciones' }, { status: 500 });
  }
}
