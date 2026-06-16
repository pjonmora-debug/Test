import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const caseRecord = await prisma.case.findUnique({
      where: { id },
      include: {
        student: true,
        responsible: { select: { id: true, fullName: true, email: true } },
        actions: { orderBy: { actionDate: 'desc' } },
        protocols: { orderBy: { activatedAt: 'desc' } },
        followups: { orderBy: { dueDate: 'asc' } },
        importRow: { select: { rawPayload: true } },
      },
    });

    if (!caseRecord) {
      return NextResponse.json({ error: 'Caso no encontrado' }, { status: 404 });
    }

    return NextResponse.json(caseRecord);
  } catch (error) {
    return NextResponse.json({ error: 'Error al consultar caso' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { priorityLevel, caseStatus, responsibleUserId, nextMilestone, normalizedReason, closedAt } = body;

    const updateData: any = {};
    if (priorityLevel) updateData.priorityLevel = priorityLevel;
    if (caseStatus) updateData.caseStatus = caseStatus;
    if (responsibleUserId !== undefined) updateData.responsibleUserId = responsibleUserId;
    if (nextMilestone) updateData.nextMilestone = new Date(nextMilestone);
    if (normalizedReason) updateData.normalizedReason = normalizedReason;
    if (closedAt) updateData.closedAt = new Date(closedAt);

    const updated = await prisma.case.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: 'Error al actualizar caso' }, { status: 500 });
  }
}
