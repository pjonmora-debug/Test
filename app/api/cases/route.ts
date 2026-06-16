import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { caseCreateSchema } from '@/lib/validators';
import { classifyRecords } from '@/lib/classifier';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    const status = searchParams.get('status');
    const course = searchParams.get('course');
    const reason = searchParams.get('reason');
    const professional = searchParams.get('professional');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const limit = parseInt(searchParams.get('limit') || '100');

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const where: any = { schoolId };
    if (status) where.caseStatus = status;
    if (reason) where.normalizedReason = reason;
    if (professional) where.responsibleUserId = professional;
    if (from) where.openedAt = { ...(where.openedAt || {}), gte: new Date(from) };
    if (to) where.openedAt = { ...(where.openedAt || {}), lte: new Date(to) };

    if (course) {
      where.student = { courseCode: course };
    }

    const cases = await prisma.case.findMany({
      where,
      orderBy: { openedAt: 'desc' },
      take: limit,
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, courseCode: true, runIdentifier: true },
        },
        responsible: { select: { id: true, fullName: true } },
        _count: { select: { actions: true, protocols: true, followups: true } },
      },
    });

    return NextResponse.json(cases);
  } catch (error) {
    return NextResponse.json({ error: 'Error al listar casos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = caseCreateSchema.parse(body);

    const classification = classifyRecords(data.originalReason, '');
    const reason = data.normalizedReason || classification.reasons[0]?.label || null;

    const caseRecord = await prisma.case.create({
      data: {
        schoolId: body.schoolId,
        studentId: data.studentId,
        openedAt: new Date(data.openedAt),
        intakeChannel: data.intakeChannel || null,
        originalReason: data.originalReason,
        normalizedReason: reason,
        priorityLevel: data.priorityLevel || classification.reasons[0]?.confidence && classification.reasons[0].confidence > 0.6 ? 'MEDIA' : 'BAJA',
        responsibleUserId: data.responsibleUserId || null,
        narrativeSnapshot: JSON.stringify(classification),
      },
    });

    return NextResponse.json(caseRecord, { status: 201 });
  } catch (error: any) {
    if (error?.issues) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear caso' }, { status: 500 });
  }
}
