import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get('schoolId');
    const type = searchParams.get('type');

    if (!schoolId) {
      return NextResponse.json({ error: 'schoolId requerido' }, { status: 400 });
    }

    const where: any = { schoolId, isActive: true };
    if (type) where.catalogType = type;

    const catalogs = await prisma.catalog.findMany({
      where,
      orderBy: [{ catalogType: 'asc' }, { code: 'asc' }],
    });

    return NextResponse.json(catalogs);
  } catch (error) {
    return NextResponse.json({ error: 'Error al listar catálogos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { schoolId, catalogType, code, label, description } = body;

    if (!schoolId || !catalogType || !code || !label) {
      return NextResponse.json({ error: 'schoolId, catalogType, code y label requeridos' }, { status: 400 });
    }

    const catalog = await prisma.catalog.upsert({
      where: {
        schoolId_catalogType_code: { schoolId, catalogType, code },
      },
      update: { label, description: description || null },
      create: { schoolId, catalogType, code, label, description: description || null },
    });

    return NextResponse.json(catalog, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al crear/actualizar catálogo' }, { status: 500 });
  }
}
