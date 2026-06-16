import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const students = await prisma.student.findMany({
      where: { schoolId, enrollmentStatus: 'active' },
      select: { courseCode: true },
      distinct: ['courseCode'],
      orderBy: { courseCode: 'asc' },
    });

    const courses = students
      .map(s => s.courseCode)
      .filter(Boolean)
      .map(code => ({ value: code!, label: code! }));

    return NextResponse.json(courses);
  } catch (error) {
    console.error('Error al listar cursos:', error);
    return NextResponse.json({ error: 'Error al listar cursos' }, { status: 500 });
  }
}
