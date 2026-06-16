import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        cases: {
          orderBy: { openedAt: 'desc' },
          include: {
            actions: { orderBy: { actionDate: 'desc' }, take: 10 },
            protocols: { orderBy: { activatedAt: 'desc' }, take: 5 },
            followups: { orderBy: { dueDate: 'desc' }, take: 10 },
            responsible: { select: { fullName: true } },
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ error: 'Estudiante no encontrado' }, { status: 404 });
    }

    return NextResponse.json(student);
  } catch (error) {
    return NextResponse.json({ error: 'Error al consultar estudiante' }, { status: 500 });
  }
}
