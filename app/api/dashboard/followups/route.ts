import { NextRequest, NextResponse } from 'next/server';
import { getFollowupAlerts } from '@/lib/kpis';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const data = await getFollowupAlerts(schoolId);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener alertas' }, { status: 500 });
  }
}
