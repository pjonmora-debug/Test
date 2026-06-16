import { NextRequest, NextResponse } from 'next/server';
import { getTimeline } from '@/lib/kpis';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    const months = parseInt(searchParams.get('months') || '12');
    const source = (searchParams.get('source') || 'all') as 'all' | 'imported' | 'seed';

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const data = await getTimeline(schoolId, months, source);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener timeline' }, { status: 500 });
  }
}
