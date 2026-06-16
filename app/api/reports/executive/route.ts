import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { fetchReportData } from '@/lib/report-queries';
import { buildExecutiveNarrative } from '@/lib/report-templates';
import { generateDocx, generatePdf } from '@/lib/report-builder';
import { generateChartSvgs } from '@/lib/report-charts';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { schoolId, generatedBy, periodStart, periodEnd, source, courseCode, cycle, caseStatus } = body;

    if (!schoolId || !periodStart || !periodEnd) {
      return NextResponse.json({ error: 'schoolId, periodStart y periodEnd requeridos' }, { status: 400 });
    }

    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) {
      return NextResponse.json({ error: 'Colegio no encontrado' }, { status: 404 });
    }

    const startDate = new Date(periodStart);
    const endDate = new Date(periodEnd);

    const reportData = await fetchReportData({
      schoolId,
      periodStart: startDate,
      periodEnd: endDate,
      source: source || 'all',
      courseCode: courseCode || undefined,
      cycle: cycle || undefined,
      caseStatus: caseStatus || undefined,
    });

    if (reportData.summary.activeCases === 0 && reportData.summary.closedCases === 0) {
      return NextResponse.json({ error: 'No hay datos para el período y filtros seleccionados' }, { status: 400 });
    }

    const user = generatedBy
      ? await prisma.user.findUnique({ where: { id: generatedBy } })
      : null;

    reportData.generatedBy = user?.fullName || undefined;

    const narrativeText = buildExecutiveNarrative(reportData);
    const chartImages = generateChartSvgs(reportData);

    const timestamp = Date.now();
    const filterSuffix = [
      source && source !== 'all' ? source : '',
      courseCode || '',
      cycle || '',
      caseStatus || '',
    ].filter(Boolean).join('_') || 'all';
    const safeFilename = `${schoolId.substring(0, 8)}_${filterSuffix}_${timestamp}`;
    const docxPath = `public/reports/${safeFilename}.docx`;
    const pdfPath = `public/reports/${safeFilename}.pdf`;

    const [docxResult, pdfResult] = await Promise.all([
      generateDocx(reportData, docxPath, narrativeText, chartImages),
      generatePdf(reportData, pdfPath, narrativeText, chartImages),
    ]);

    const reportRun = await prisma.reportRun.create({
      data: {
        schoolId,
        generatedBy: generatedBy || null,
        reportType: 'executive',
        periodStart: startDate,
        periodEnd: endDate,
        filtersJson: JSON.stringify({ source, courseCode, cycle, caseStatus }),
        outputDocxUrl: `/${docxResult}`,
        outputPdfUrl: `/${pdfResult}`,
      },
    });

    return NextResponse.json({
      id: reportRun.id,
      docxUrl: `/${docxResult}`,
      pdfUrl: `/${pdfResult}`,
      message: 'Informe generado exitosamente',
    });
  } catch (error) {
    console.error('Error al generar informe:', error);
    return NextResponse.json({ error: 'Error al generar informe' }, { status: 500 });
  }
}
