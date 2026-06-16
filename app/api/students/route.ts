import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { studentCreateSchema } from '@/lib/validators';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    const course = searchParams.get('course');
    const cycle = searchParams.get('cycle');
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const where: any = { schoolId };
    if (course) where.courseCode = course;
    if (cycle) where.cycle = cycle;
    if (status) where.enrollmentStatus = status;
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { runIdentifier: { contains: search } },
        { internalCode: { contains: search } },
      ];
    }

    const students = await prisma.student.findMany({
      where,
      orderBy: { lastName: 'asc' },
      include: {
        _count: { select: { cases: true } },
      },
    });

    return NextResponse.json(students);
  } catch (error) {
    return NextResponse.json({ error: 'Error al listar estudiantes' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = studentCreateSchema.parse(body);
    if (!body.schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const student = await prisma.student.create({
      data: { ...data, schoolId: body.schoolId },
    });

    return NextResponse.json(student, { status: 201 });
  } catch (error: any) {
    if (error?.issues) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear estudiante' }, { status: 500 });
  }
}
