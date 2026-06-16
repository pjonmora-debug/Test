import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const reports = await prisma.reportRun.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        generator: { select: { fullName: true } },
      },
    });

    return NextResponse.json(reports);
  } catch (error) {
    return NextResponse.json({ error: 'Error al listar informes' }, { status: 500 });
  }
}
