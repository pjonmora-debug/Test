import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const importRecord = await prisma.import.findUnique({
      where: { id },
      include: { rows: { where: { status: { in: ['classified', 'normalized', 'exception', 'reviewed'] } } } },
    });
    if (!importRecord) {
      return NextResponse.json({ error: 'Importación no encontrada' }, { status: 404 });
    }

    let createdStudents = 0;
    let createdCases = 0;
    let createdActions = 0;
    let createdProtocols = 0;
    let errorCount = 0;

    for (const row of importRecord.rows) {
      try {
        if (!row.normalizedPayload) continue;
        const payload = JSON.parse(row.normalizedPayload);

        let classification = null;
        if (payload.classification) classification = payload.classification;

        const schoolId = importRecord.schoolId;
        const studentName = payload.studentName || '';
        const firstName = payload.firstName || studentName.split(' ')[0] || 'Sin nombre';
        const lastName = payload.lastName || studentName.split(' ').slice(1).join(' ') || '';
        const courseCode = payload.courseCode || 'S/C';
        const cycle = payload.cycle || null;
        const priorityLevel = payload.priorityLevel || 'MEDIA';
        const intakeChannel = payload.intakeChannel || 'espontaneo';
        const originalReason = payload.originalReason || '';
        const actionsRaw = payload.actionsRaw || '';

        let openedAt: Date;
        if (payload.date && payload.date !== 'Invalid Date') {
          openedAt = new Date(payload.date);
        } else {
          openedAt = row.createdAt;
        }
        if (isNaN(openedAt.getTime())) openedAt = row.createdAt;

        const normalizedReason = classification?.reasons?.[0]?.label || null;

        let student = await prisma.student.findFirst({
          where: {
            schoolId,
            firstName,
            lastName,
            courseCode,
          },
        });

        if (!student) {
          student = await prisma.student.create({
            data: {
              schoolId,
              firstName,
              lastName,
              courseCode: courseCode,
              cycle,
            },
          });
          createdStudents++;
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
            narrativeSnapshot: JSON.stringify(classification || {}),
          },
        });
        createdCases++;

        if (actionsRaw && actionsRaw.trim()) {
          const actionTypes = classification?.actions || [];
          if (actionTypes.length > 0) {
            for (const act of actionTypes) {
              await prisma.action.create({
                data: {
                  caseId: caseRecord.id,
                  actionDate: openedAt,
                  actionType: act.code,
                  actionSummary: act.label,
                  actorRole: 'sistema',
                  outcome: 'registrado',
                },
              });
              createdActions++;
            }
          } else {
            await prisma.action.create({
              data: {
                caseId: caseRecord.id,
                actionDate: openedAt,
                actionType: 'REGISTRO_GENERAL',
                actionSummary: actionsRaw.substring(0, 500),
                actorRole: 'sistema',
                outcome: 'pendiente',
              },
            });
            createdActions++;
          }
        }

        const protocolTypes = classification?.protocols || [];
        for (const prot of protocolTypes) {
          await prisma.protocol.create({
            data: {
              caseId: caseRecord.id,
              protocolType: prot.code,
              triggerReason: `Clasificación automática: ${prot.label} (confianza: ${prot.confidence})`,
              activatedAt: openedAt,
              protocolStatus: 'active',
            },
          });
          createdProtocols++;
        }

        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'consolidated', validationErrors: null },
        });
      } catch (err) {
        errorCount++;
        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'consolidation_error', validationErrors: String(err) },
        }).catch(() => {});
      }
    }

    const finalStatus = errorCount === 0 ? 'consolidated' : 'consolidated_with_errors';

    await prisma.import.update({
      where: { id },
      data: {
        status: finalStatus,
        validRows: createdCases,
        errorRows: errorCount,
      },
    });

    return NextResponse.json({
      status: finalStatus,
      summary: {
        studentsCreated: createdStudents,
        casesCreated: createdCases,
        actionsCreated: createdActions,
        protocolsCreated: createdProtocols,
        errors: errorCount,
      },
    });
  } catch (error) {
    console.error('Error en consolidación:', error);
    return NextResponse.json({ error: 'Error al consolidar importación' }, { status: 500 });
  }
}
