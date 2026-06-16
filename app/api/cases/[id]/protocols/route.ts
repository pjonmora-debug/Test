import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { protocolCreateSchema } from '@/lib/validators';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const data = protocolCreateSchema.parse(body);

    const caseRecord = await prisma.case.findUnique({ where: { id } });
    if (!caseRecord) {
      return NextResponse.json({ error: 'Caso no encontrado' }, { status: 404 });
    }

    const protocol = await prisma.protocol.create({
      data: {
        caseId: id,
        protocolType: data.protocolType,
        triggerReason: data.triggerReason,
        activatedAt: new Date(data.activatedAt),
      },
    });

    return NextResponse.json(protocol, { status: 201 });
  } catch (error: any) {
    if (error?.issues) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al activar protocolo' }, { status: 500 });
  }
}
