import { NextRequest, NextResponse } from 'next/server';
import { getSummary } from '@/lib/kpis';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const source = (searchParams.get('source') || 'all') as 'all' | 'imported' | 'seed';

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const startDate = from ? new Date(from) : undefined;
    const endDate = to ? new Date(to) : undefined;

    const summary = await getSummary(schoolId, startDate, endDate, source);
    return NextResponse.json(summary);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener resumen' }, { status: 500 });
  }
}
