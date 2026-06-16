import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { actionCreateSchema } from '@/lib/validators';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const data = actionCreateSchema.parse(body);

    const caseRecord = await prisma.case.findUnique({ where: { id } });
    if (!caseRecord) {
      return NextResponse.json({ error: 'Caso no encontrado' }, { status: 404 });
    }

    const action = await prisma.action.create({
      data: {
        caseId: id,
        actionDate: new Date(data.actionDate),
        actionType: data.actionType,
        actionSummary: data.actionSummary,
        actorRole: data.actorRole || null,
        outcome: data.outcome || null,
        createdBy: body.createdBy || null,
      },
    });

    return NextResponse.json(action, { status: 201 });
  } catch (error: any) {
    if (error?.issues) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear acción' }, { status: 500 });
  }
}
