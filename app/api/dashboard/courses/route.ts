import { NextRequest, NextResponse } from 'next/server';
import { getCourseConcentration } from '@/lib/kpis';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    const source = (searchParams.get('source') || 'all') as 'all' | 'imported' | 'seed';

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const data = await getCourseConcentration(schoolId, source);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener concentración por curso' }, { status: 500 });
  }
}
