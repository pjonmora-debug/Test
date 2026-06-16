import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { followupCreateSchema } from '@/lib/validators';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const data = followupCreateSchema.parse(body);

    const caseRecord = await prisma.case.findUnique({ where: { id } });
    if (!caseRecord) {
      return NextResponse.json({ error: 'Caso no encontrado' }, { status: 404 });
    }

    const followup = await prisma.followup.create({
      data: {
        caseId: id,
        commitmentText: data.commitmentText,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        alertLevel: data.alertLevel || null,
      },
    });

    return NextResponse.json(followup, { status: 201 });
  } catch (error: any) {
    if (error?.issues) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear seguimiento' }, { status: 500 });
  }
}
