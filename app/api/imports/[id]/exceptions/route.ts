import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const exceptions = await prisma.importRow.findMany({
      where: { importId: id, status: 'exception' },
      orderBy: [{ sheetName: 'asc' }, { rowNumber: 'asc' }],
    });

    return NextResponse.json({
      total: exceptions.length,
      rows: exceptions.map(r => ({
        id: r.id,
        sheetName: r.sheetName,
        rowNumber: r.rowNumber,
        status: r.status,
        rawPayload: r.rawPayload ? JSON.parse(r.rawPayload) : null,
        normalizedPayload: r.normalizedPayload ? JSON.parse(r.normalizedPayload) : null,
        validationErrors: r.validationErrors,
        manualOverride: r.manualOverride,
        reviewedAt: r.reviewedAt,
        reviewedBy: r.reviewedBy,
        reviewNotes: r.reviewNotes,
        createdAt: r.createdAt,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Error al consultar excepciones' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { rowId } = body;

    if (!rowId) {
      return NextResponse.json({ error: 'rowId requerido' }, { status: 400 });
    }

    const row = await prisma.importRow.findFirst({
      where: { id: rowId, importId: id },
    });
    if (!row) {
      return NextResponse.json({ error: 'Fila no encontrada' }, { status: 404 });
    }

    const existingPayload = row.normalizedPayload ? JSON.parse(row.normalizedPayload) : {};
    const existingClassification = existingPayload.classification || { reasons: [], actions: [], protocols: [] };

    const manualReasonCode = body.reasonCode || existingClassification.reasons?.[0]?.code || null;
    const manualReasonLabel = body.reasonLabel || existingClassification.reasons?.[0]?.label || null;
    const manualActionCodes = body.actionCodes || existingClassification.actions?.map((a: any) => a.code) || [];
    const manualActionLabels = body.actionLabels || existingClassification.actions?.map((a: any) => a.label) || [];
    const manualProtocolCodes = body.protocolCodes || existingClassification.protocols?.map((a: any) => a.code) || [];
    const manualProtocolLabels = body.protocolLabels || existingClassification.protocols?.map((a: any) => a.label) || [];
    const manualPriorityLevel = body.priorityLevel || existingPayload.priorityLevel || 'MEDIA';
    const reviewNotes = body.reviewNotes || row.reviewNotes || '';

    const manualReview = {
      reviewedAt: new Date().toISOString(),
      reviewedBy: body.reviewedBy || 'manual',
      reasonCode: manualReasonCode,
      reasonLabel: manualReasonLabel,
      actionCodes: manualActionCodes,
      actionLabels: manualActionLabels,
      protocolCodes: manualProtocolCodes,
      protocolLabels: manualProtocolLabels,
      priorityLevel: manualPriorityLevel,
      reviewNotes,
    };

    const updatedPayload = {
      ...existingPayload,
      priorityLevel: manualPriorityLevel,
      classification: {
        ...existingClassification,
        reasons: manualReasonCode ? [{ catalogType: 'reason', code: manualReasonCode, label: manualReasonLabel, confidence: 1 }] : existingClassification.reasons,
        actions: manualActionCodes.length > 0
          ? manualActionCodes.map((code: string, i: number) => ({ catalogType: 'action', code, label: manualActionLabels[i] || code, confidence: 1 }))
          : existingClassification.actions,
        protocols: manualProtocolCodes.length > 0
          ? manualProtocolCodes.map((code: string, i: number) => ({ catalogType: 'protocol', code, label: manualProtocolLabels[i] || code, confidence: 1 }))
          : existingClassification.protocols,
        overallConfidence: 1,
        requiresReview: false,
        wasReviewed: true,
      },
      manualReview,
    };

    await prisma.importRow.update({
      where: { id: rowId },
      data: {
        status: 'reviewed',
        normalizedPayload: JSON.stringify(updatedPayload),
        manualOverride: true,
        reviewedAt: new Date(),
        reviewedBy: body.reviewedBy || 'manual',
        reviewNotes,
        validationErrors: null,
      },
    });

    const updated = await prisma.importRow.findUnique({ where: { id: rowId } });

    return NextResponse.json({
      message: 'Corrección guardada',
      row: {
        id: updated!.id,
        sheetName: updated!.sheetName,
        rowNumber: updated!.rowNumber,
        status: updated!.status,
        manualOverride: updated!.manualOverride,
        reviewedAt: updated!.reviewedAt,
        reviewedBy: updated!.reviewedBy,
        reviewNotes: updated!.reviewNotes,
        normalizedPayload: updated!.normalizedPayload ? JSON.parse(updated!.normalizedPayload) : null,
      },
    });
  } catch (error) {
    console.error('Error al guardar corrección:', error);
    return NextResponse.json({ error: 'Error al guardar corrección' }, { status: 500 });
  }
}
