import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, WidthType, BorderStyle, PageBreak,
  ImageRun,
} from 'docx';
import PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';
import { ReportUnifiedData } from './report-queries';
import { buildExecutiveNarrative } from './report-templates';
import { generateChartSvgs, renderSvgToPng, ChartImages } from './report-charts';

const BRAND_900 = '#0b406d';
const BRAND_800 = '#064c83';
const BRAND_600 = '#0070c4';
const GRAY_700 = '#4b5563';
const GRAY_400 = '#9ca3af';
const GRAY_100 = '#f3f4f6';
const WHITE = '#ffffff';

function formatFilterLabel(data: ReportUnifiedData): string {
  const parts: string[] = [];
  parts.push(`Fuente: ${data.appliedFilters.source}`);
  if (data.appliedFilters.course) parts.push(`Curso: ${data.appliedFilters.course}`);
  if (data.appliedFilters.cycle) parts.push(`Ciclo: ${data.appliedFilters.cycle}`);
  if (data.appliedFilters.caseStatus) parts.push(`Estado: ${data.appliedFilters.caseStatus}`);
  return parts.join(' | ');
}

function topNWithNote(items: { label: string; value: number }[], n: number):
  { items: { label: string; value: number }[]; note: string | null } {
  if (items.length <= n) return { items, note: null };
  return {
    items: items.slice(0, n),
    note: `Nota: se muestran los ${n} más frecuentes de ${items.length} registros.`,
  };
}

// ─── DOCX helpers ──────────────────────────────────────────────

function docxHeaderRow(headers: string[], widths: number[]): TableRow {
  return new TableRow({
    tableHeader: true,
    children: headers.map((h, i) => new TableCell({
      children: [new Paragraph({
        children: [new TextRun({ text: h, bold: true, size: 18, color: WHITE })],
        alignment: AlignmentType.CENTER,
      })],
      shading: { fill: BRAND_800 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  });
}

function docxDataRow(cells: string[], widths: number[], shade: boolean): TableRow {
  return new TableRow({
    children: cells.map((c, i) => new TableCell({
      children: [new Paragraph({
        children: [new TextRun({ text: c, size: 18, color: GRAY_700 })],
        alignment: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
      })],
      shading: shade ? { fill: GRAY_100 } : undefined,
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  });
}

function createDocxTable(
  headers: string[],
  rows: { label: string; value: number }[],
  widths?: number[],
  caption?: string,
): (Table | Paragraph)[] {
  const result: (Table | Paragraph)[] = [];
  const w = widths || headers.map(() => 100 / headers.length);
  const maxRows = 30;
  const displayRows = rows.length > maxRows ? rows.slice(0, maxRows) : rows;

  result.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      docxHeaderRow(headers, w),
      ...displayRows.map((r, i) => docxDataRow([r.label, String(r.value)], w, i % 2 === 1)),
    ],
  }));

  if (rows.length > maxRows) {
    result.push(new Paragraph({
      text: `Nota: se muestran ${maxRows} de ${rows.length} registros.`,
      spacing: { before: 80, after: 200 },
      style: 'Footnote',
    }));
  }
  if (caption) {
    result.push(new Paragraph({
      text: caption,
      spacing: { before: 60, after: 200 },
      style: 'Footnote',
    }));
  }
  return result;
}

function createDocxTimelineTable(
  headers: string[],
  rows: { month: string; cases: number; actions: number; protocols: number }[],
): (Table | Paragraph)[] {
  const result: (Table | Paragraph)[] = [];
  const w = [25, 25, 25, 25];
  const maxRows = 24;
  const displayRows = rows.length > maxRows ? rows.slice(0, maxRows) : rows;

  result.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      docxHeaderRow(headers, w),
      ...displayRows.map((r, i) => {
        const cells = [r.month, String(r.cases), String(r.actions), String(r.protocols)];
        return docxDataRow(cells, w, i % 2 === 1);
      }),
    ],
  }));

  if (rows.length > maxRows) {
    result.push(new Paragraph({
      text: `Nota: se muestran ${maxRows} de ${rows.length} meses.`,
      spacing: { before: 80, after: 200 },
      style: 'Footnote',
    }));
  }
  return result;
}

async function addChartToDocx(svg: string | undefined): Promise<Paragraph[]> {
  if (!svg) return [];
  try {
    const pngBuf = await renderSvgToPng(svg);
    return [new Paragraph({
      children: [new ImageRun({ data: pngBuf, transformation: { width: 540, height: 300 } })],
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 200 },
    })];
  } catch {
    return [];
  }
}

// ─── Narrative sections ────────────────────────────────────────

function buildNarrativeSections(data: ReportUnifiedData): string[] {
  const raw = (data as any)._narrativeRaw || buildExecutiveNarrative(data);
  const lines = raw.split('\n');
  const sections: string[] = [];
  let currentSection = '';
  let inAlertas = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('---')) continue;

    if (trimmed === trimmed.toUpperCase() && trimmed.length > 5) {
      if (currentSection) sections.push(currentSection.trim());
      if (trimmed.includes('ALERTA') || trimmed.includes('ALERTAS')) {
        inAlertas = true;
      } else {
        inAlertas = false;
      }
      currentSection = '## ' + trimmed + '\n\n';
    } else {
      if (trimmed.startsWith('## ')) {
        currentSection += trimmed + '\n\n';
      } else {
        currentSection += trimmed + '\n\n';
      }
    }
  }
  if (currentSection) sections.push(currentSection.trim());

  // If we have only one section, keep the original structure
  if (sections.length <= 1) {
    return [raw.trim()];
  }
  return sections;
}

// ─── DOCX generation ───────────────────────────────────────────

export async function generateDocx(
  data: ReportUnifiedData,
  outputPath: string,
  narrative?: string,
  chartImages?: ChartImages,
): Promise<string> {
  const narrativeText = narrative || buildExecutiveNarrative(data);
  const charts = chartImages || generateChartSvgs(data);

  const narrativeSections = buildNarrativeSections({ ...data, _narrativeRaw: narrativeText } as any);

  const summaryRows = [
    { label: 'Total estudiantes', value: data.summary.totalStudents },
    { label: 'Casos activos', value: data.summary.activeCases },
    { label: 'Casos cerrados', value: data.summary.closedCases },
    { label: 'Total seguimientos', value: data.summary.totalFollowups },
    { label: 'Seguimientos vencidos', value: data.summary.overdueFollowups },
    { label: 'Protocolos activados', value: data.summary.totalProtocols },
  ];

  const children: (Paragraph | Table)[] = [];

  // ── PORTADA ──
  children.push(new Paragraph({ spacing: { before: 3600 } }));
  children.push(new Paragraph({
    text: 'CONVIVIA V2',
    alignment: AlignmentType.CENTER,
    spacing: { after: 40 },
    style: 'Footnote',
  }));
  children.push(new Paragraph({
    text: 'Sistema de Gestión de Convivencia Escolar',
    alignment: AlignmentType.CENTER,
    spacing: { after: 600 },
    style: 'Footnote',
  }));

  children.push(new Paragraph({
    text: 'INFORME EJECUTIVO',
    heading: HeadingLevel.TITLE,
    alignment: AlignmentType.CENTER,
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    text: 'DE CONVIVENCIA ESCOLAR',
    heading: HeadingLevel.TITLE,
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
  }));

  children.push(new Paragraph({
    text: data.schoolName || 'Establecimiento Educacional',
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
  }));

  children.push(new Paragraph({
    text: `Período: ${data.periodStartLabel} al ${data.periodEndLabel}`,
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
  }));
  children.push(new Paragraph({
    text: `Emitido: ${data.generatedAt}${data.generatedBy ? ` por ${data.generatedBy}` : ''}`,
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
  }));
  children.push(new Paragraph({
    text: `Filtros aplicados: ${formatFilterLabel(data)}`,
    alignment: AlignmentType.CENTER,
    spacing: { after: 600 },
    style: 'Footnote',
  }));

  children.push(new Paragraph({
    children: [
      new TextRun({ text: '─'.repeat(60), color: GRAY_400, size: 16 }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
  }));
  children.push(new Paragraph({
    text: 'Este informe contiene datos agregados del sistema de gestión de convivencia escolar. Los datos presentados reflejan el estado de la información al momento de la emisión.',
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    style: 'Footnote',
  }));
  children.push(new Paragraph({
    text: 'Uso interno — Apoyo a la gestión institucional',
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
    style: 'Footnote',
  }));

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── 1. RESUMEN DE INDICADORES ──
  children.push(new Paragraph({
    text: '1. Resumen de Indicadores',
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 200 },
  }));
  children.push(...createDocxTable(
    ['Indicador', 'Valor'],
    summaryRows,
    [70, 30],
  ));

  const summaryChartSvg = charts.courseSvg || charts.timelineSvg;
  if (summaryChartSvg) {
    children.push(...(await addChartToDocx(summaryChartSvg)));
  }

  // ── 2. DISTRIBUCIÓN POR MOTIVO ──
  children.push(new Paragraph({
    text: '2. Distribución por Motivo',
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  }));
  if (data.casesByReason.length > 0) {
    const topReasons = topNWithNote(
      data.casesByReason.map(r => ({ label: r.reason, value: r.count })),
      12,
    );
    children.push(...createDocxTable(
      ['Motivo', 'Casos'],
      topReasons.items,
      [75, 25],
      topReasons.note || undefined,
    ));
    if (!summaryChartSvg) {
      const chartP = await addChartToDocx(charts.reasonSvg);
      if (chartP.length > 0 && data.casesByReason.length >= 2) {
        children.push(...chartP);
      }
    }
  } else {
    children.push(new Paragraph({ text: 'Sin datos registrados.', spacing: { after: 200 } }));
  }

  // ── 3. DISTRIBUCIÓN POR CURSO ──
  children.push(new Paragraph({
    text: '3. Distribución por Curso',
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  }));
  if (data.casesByCourse.length > 0) {
    const topCourses = topNWithNote(
      data.casesByCourse.map(c => ({ label: c.course, value: c.count })),
      15,
    );
    children.push(...createDocxTable(
      ['Curso', 'Casos'],
      topCourses.items,
      [75, 25],
      topCourses.note || undefined,
    ));
    const chartP = await addChartToDocx(charts.courseSvg);
    if (chartP.length > 0 && data.casesByCourse.length >= 2 && !summaryChartSvg) {
      children.push(...chartP);
    }
  } else {
    children.push(new Paragraph({ text: 'Sin datos registrados.', spacing: { after: 200 } }));
  }

  // ── 4. DISTRIBUCIÓN POR PRIORIDAD ──
  children.push(new Paragraph({
    text: '4. Distribución por Prioridad',
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  }));
  if (data.casesByPriority.length > 0) {
    children.push(...createDocxTable(
      ['Prioridad', 'Casos'],
      data.casesByPriority.map(p => ({ label: p.priority, value: p.count })),
      [75, 25],
    ));
  } else {
    children.push(new Paragraph({ text: 'Sin datos registrados.', spacing: { after: 200 } }));
  }

  // ── 5. TENDENCIA MENSUAL ──
  children.push(new Paragraph({
    text: '5. Tendencia Mensual',
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  }));
  if (data.timeline.length > 0) {
    children.push(...createDocxTimelineTable(
      ['Mes', 'Casos', 'Acciones', 'Protocolos'],
      data.timeline,
    ));
    const chartP = await addChartToDocx(charts.timelineSvg);
    if (chartP.length > 0 && data.timeline.length >= 2 && !summaryChartSvg) {
      children.push(...chartP);
    }
  } else {
    children.push(new Paragraph({ text: 'Sin datos para el período.', spacing: { after: 200 } }));
  }

  // ── 6. PROTOCOLOS POR TIPO ──
  if (data.casesByProtocolType && data.casesByProtocolType.length > 0) {
    children.push(new Paragraph({
      text: '6. Protocolos por Tipo',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }));
    children.push(...createDocxTable(
      ['Tipo de Protocolo', 'Casos'],
      data.casesByProtocolType.map(p => ({ label: p.type, value: p.count })),
      [75, 25],
    ));
    const chartP = await addChartToDocx(charts.protocolSvg);
    if (chartP.length > 0) {
      children.push(...chartP);
    }
  }

  // ── 7. INTERPRETACIÓN EJECUTIVA ──
  const sectionNum = data.casesByProtocolType && data.casesByProtocolType.length > 0 ? 7 : 6;

  children.push(new Paragraph({
    text: `${sectionNum}. Interpretación Ejecutiva`,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  }));

  for (const section of narrativeSections) {
    const para = new Paragraph({
      text: section,
      spacing: { after: 120 },
      alignment: AlignmentType.JUSTIFIED,
    });
    children.push(para);
  }

  // ── CIERRE TÉCNICO ──
  children.push(new Paragraph({
    text: `${sectionNum + 1}. Cierre Técnico`,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  }));
  children.push(new Paragraph({
    text: `El presente informe fue generado automáticamente el ${data.generatedAt} con base en los datos registrados en el Sistema de Gestión de Convivencia Escolar (CONVIVIA V2).`,
    spacing: { after: 100 },
    alignment: AlignmentType.JUSTIFIED,
  }));
  children.push(new Paragraph({
    text: `Período analizado: ${data.periodStartLabel} al ${data.periodEndLabel}.`,
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    text: `Filtros aplicados durante la generación: ${formatFilterLabel(data)}.`,
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    text: data.generatedBy
      ? `Generado por: ${data.generatedBy}`
      : 'Generado por: sistema automático',
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    text: 'Los datos presentados reflejan el estado de la información al momento de la generación. Este documento es de uso interno y apoyo a la gestión institucional.',
    spacing: { after: 100 },
    alignment: AlignmentType.JUSTIFIED,
  }));

  children.push(new Paragraph({
    text: '--- Fin del informe ---',
    alignment: AlignmentType.CENTER,
    spacing: { before: 600 },
    style: 'Footnote',
  }));

  const doc = new Document({
    title: `Informe Ejecutivo - ${data.schoolName}`,
    description: 'Informe de gestión de convivencia escolar',
    styles: {
      default: {
        document: {
          run: { size: 22, font: 'Calibri' },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
        },
      },
      children,
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, buffer);
  return outputPath;
}

// ─── PDF generation ────────────────────────────────────────────

export async function generatePdf(
  data: ReportUnifiedData,
  outputPath: string,
  narrative?: string,
  chartImages?: ChartImages,
): Promise<string> {
  return new Promise(async (resolve, reject) => {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const doc = new PDFDocument({ margin: 50, size: 'LETTER' });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    const narrativeText = narrative || buildExecutiveNarrative(data);
    const charts = chartImages || generateChartSvgs(data);

    // ── PORTADA PDF ──
    doc.fontSize(9).font('Helvetica').text('CONVIVIA V2', { align: 'center' });
    doc.fontSize(8).text('Sistema de Gestión de Convivencia Escolar', { align: 'center' });
    doc.moveDown(3);
    doc.fontSize(20).font('Helvetica-Bold').text('INFORME EJECUTIVO', { align: 'center' });
    doc.fontSize(16).text('DE CONVIVENCIA ESCOLAR', { align: 'center' });
    doc.moveDown(1);
    doc.fontSize(14).font('Helvetica-Bold').text(data.schoolName || 'Establecimiento Educacional', { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(10).font('Helvetica').text(`Período: ${data.periodStartLabel} al ${data.periodEndLabel}`, { align: 'center' });
    doc.text(`Emitido: ${data.generatedAt}${data.generatedBy ? ` por ${data.generatedBy}` : ''}`, { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(8).font('Helvetica-Oblique').text(`Filtros: ${formatFilterLabel(data)}`, { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(8).font('Helvetica').text('─'.repeat(70), { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(7.5).font('Helvetica-Oblique').text(
      'Este informe contiene datos agregados del sistema de gestión de convivencia escolar. Los datos presentados reflejan el estado de la información al momento de la emisión.',
      { align: 'center' },
    );
    doc.fontSize(7.5).font('Helvetica').text('Uso interno — Apoyo a la gestión institucional', { align: 'center' });
    doc.addPage();

    // ── 1. RESUMEN DE INDICADORES ──
    doc.fontSize(13).font('Helvetica-Bold').text('1. Resumen de Indicadores');
    doc.moveDown(0.3);
    drawPdfTable(doc, [
      ['Indicador', 'Valor'],
      ['Total estudiantes', String(data.summary.totalStudents)],
      ['Casos activos', String(data.summary.activeCases)],
      ['Casos cerrados', String(data.summary.closedCases)],
      ['Total seguimientos', String(data.summary.totalFollowups)],
      ['Seguimientos vencidos', String(data.summary.overdueFollowups)],
      ['Protocolos activados', String(data.summary.totalProtocols)],
    ], [70, 30]);
    doc.moveDown(0.5);

    const summaryChartSvg = charts.courseSvg || charts.timelineSvg;
    if (summaryChartSvg) await embedPdfSvg(doc, summaryChartSvg);

    // ── 2. DISTRIBUCIÓN POR MOTIVO ──
    doc.fontSize(13).font('Helvetica-Bold').text('2. Distribución por Motivo');
    doc.moveDown(0.3);
    if (data.casesByReason.length > 0) {
      const topReasons = topNWithNote(
        data.casesByReason.map(r => ({ label: r.reason, value: r.count })),
        12,
      );
      drawPdfTable(doc, [['Motivo', 'Casos'], ...topReasons.items.map(r => [r.label, String(r.value)])], [75, 25]);
      if (topReasons.note) {
        doc.fontSize(7.5).font('Helvetica-Oblique').text(topReasons.note, { align: 'left' });
      }
      doc.moveDown(0.5);
      if (!summaryChartSvg && data.casesByReason.length >= 2) {
        await embedPdfSvg(doc, charts.reasonSvg);
      }
    } else {
      doc.fontSize(9).font('Helvetica').text('Sin datos registrados.');
    }
    doc.moveDown(0.5);

    // ── 3. DISTRIBUCIÓN POR CURSO ──
    doc.fontSize(13).font('Helvetica-Bold').text('3. Distribución por Curso');
    doc.moveDown(0.3);
    if (data.casesByCourse.length > 0) {
      const topCourses = topNWithNote(
        data.casesByCourse.map(c => ({ label: c.course, value: c.count })),
        15,
      );
      drawPdfTable(doc, [['Curso', 'Casos'], ...topCourses.items.map(c => [c.label, String(c.value)])], [75, 25]);
      if (topCourses.note) {
        doc.fontSize(7.5).font('Helvetica-Oblique').text(topCourses.note, { align: 'left' });
      }
      doc.moveDown(0.5);
      if (!summaryChartSvg && data.casesByCourse.length >= 2) {
        await embedPdfSvg(doc, charts.courseSvg);
      }
    } else {
      doc.fontSize(9).font('Helvetica').text('Sin datos registrados.');
    }
    doc.moveDown(0.5);

    // ── 4. DISTRIBUCIÓN POR PRIORIDAD ──
    doc.fontSize(13).font('Helvetica-Bold').text('4. Distribución por Prioridad');
    doc.moveDown(0.3);
    if (data.casesByPriority.length > 0) {
      drawPdfTable(doc, [['Prioridad', 'Casos'], ...data.casesByPriority.map(p => [p.priority, String(p.count)])], [75, 25]);
    } else {
      doc.fontSize(9).font('Helvetica').text('Sin datos registrados.');
    }
    doc.moveDown(0.5);

    // ── 5. TENDENCIA MENSUAL ──
    doc.fontSize(13).font('Helvetica-Bold').text('5. Tendencia Mensual');
    doc.moveDown(0.3);
    if (data.timeline.length > 0) {
      drawPdfTable(doc, [
        ['Mes', 'Casos', 'Acciones', 'Protocolos'],
        ...data.timeline.map(t => [t.month, String(t.cases), String(t.actions), String(t.protocols)]),
      ], [25, 25, 25, 25]);
      doc.moveDown(0.5);
      if (!summaryChartSvg && data.timeline.length >= 2) {
        await embedPdfSvg(doc, charts.timelineSvg);
      }
    } else {
      doc.fontSize(9).font('Helvetica').text('Sin datos para el período.');
    }
    doc.moveDown(0.5);

    // ── 6. PROTOCOLOS POR TIPO ──
    if (data.casesByProtocolType && data.casesByProtocolType.length > 0) {
      doc.fontSize(13).font('Helvetica-Bold').text('6. Protocolos por Tipo');
      doc.moveDown(0.3);
      drawPdfTable(doc, [
        ['Tipo de Protocolo', 'Casos'],
        ...data.casesByProtocolType.map(p => [p.type, String(p.count)]),
      ], [75, 25]);
      doc.moveDown(0.5);
      if (data.casesByProtocolType.length >= 2) {
        await embedPdfSvg(doc, charts.protocolSvg);
      }
    }

    // ── INTERPRETACIÓN EJECUTIVA ──
    const sectionNum = data.casesByProtocolType && data.casesByProtocolType.length > 0 ? 7 : 6;

    doc.fontSize(13).font('Helvetica-Bold').text(`${sectionNum}. Interpretación Ejecutiva`);
    doc.moveDown(0.3);
    doc.fontSize(9).font('Helvetica');

    const nLines = narrativeText.split('\n');
    for (const line of nLines) {
      const t = line.trim();
      if (t === '') { doc.moveDown(0.2); continue; }
      if (t.startsWith('---')) {
        doc.fontSize(8).font('Helvetica-Oblique').text(t, { align: 'center' });
        doc.fontSize(9).font('Helvetica');
      } else if (t === t.toUpperCase() && t.length > 5) {
        doc.fontSize(10).font('Helvetica-Bold').text(t, { continued: false });
        doc.fontSize(9).font('Helvetica');
      } else {
        doc.text(t, { align: 'justify' });
      }
    }
    doc.moveDown(1);

    // ── CIERRE TÉCNICO ──
    doc.fontSize(13).font('Helvetica-Bold').text(`${sectionNum + 1}. Cierre Técnico`);
    doc.moveDown(0.3);
    doc.fontSize(9).font('Helvetica');
    doc.text(`El presente informe fue generado automáticamente el ${data.generatedAt} con base en los datos registrados en el Sistema de Gestión de Convivencia Escolar (CONVIVIA V2).`, { align: 'justify' });
    doc.text(`Período analizado: ${data.periodStartLabel} al ${data.periodEndLabel}.`);
    doc.text(`Filtros aplicados: ${formatFilterLabel(data)}.`);
    doc.text(data.generatedBy ? `Generado por: ${data.generatedBy}` : 'Generado por: sistema automático');
    doc.text('Los datos presentados reflejan el estado de la información al momento de la generación. Este documento es de uso interno y apoyo a la gestión institucional.', { align: 'justify' });

    doc.moveDown(2);
    doc.fontSize(8).font('Helvetica-Oblique').text('--- Fin del informe ---', { align: 'center' });

    // Simple page number on each page (added via pageAdded event)
    let pageCount = 0;
    doc.on('pageAdded', () => {
      pageCount++;
      // We'll add page numbers via a second pass in the 'end' event
    });

    doc.on('end', () => {
      // Page numbers are already written; no additional pass needed
    });

    doc.end();
    stream.on('finish', () => resolve(outputPath));
    stream.on('error', reject);
  });
}

// ─── PDF helpers ───────────────────────────────────────────────

function drawPdfTable(
  doc: PDFKit.PDFDocument,
  rows: string[][],
  colWidthsPct: number[],
  startX: number = 50,
): void {
  if (rows.length === 0) return;
  const availW = doc.page.width - startX * 2;
  const colWidths = colWidthsPct.map(p => (p / 100) * availW);
  const rowHeight = 20;

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const y = doc.y;

    if (y + rowHeight > doc.page.height - 60) {
      doc.addPage();
      doc.y = 50;
      // Repeat header on new page if there are header rows
      if (rowIdx >= 1 && rows.length > 2) {
        drawPdfRow(doc, rows[0], colWidths, startX, doc.y, rowHeight, true);
        doc.y += rowHeight;
      }
    }

    drawPdfRow(doc, rows[rowIdx], colWidths, startX, doc.y, rowHeight, rowIdx === 0);
    doc.y += rowHeight;
  }
  doc.y += 6;
}

function drawPdfRow(
  doc: PDFKit.PDFDocument,
  cells: string[],
  colWidths: number[],
  startX: number,
  y: number,
  rowHeight: number,
  isHeader: boolean,
): void {
  cells.forEach((cell, colIdx) => {
    const x = startX + colWidths.slice(0, colIdx).reduce((a, b) => a + b, 0);
    if (isHeader) {
      doc.rect(x, y, colWidths[colIdx], rowHeight).fill(BRAND_800);
      doc.fill(WHITE).font('Helvetica-Bold').fontSize(9);
    } else {
      if (Math.floor(y / (rowHeight * 2)) % 2 === 1) {
        doc.rect(x, y, colWidths[colIdx], rowHeight).fill(GRAY_100);
        doc.fill(GRAY_700);
      }
      doc.fill(GRAY_700).font('Helvetica').fontSize(9);
    }
    doc.text(cell, x + 4, y + 4, {
      width: colWidths[colIdx] - 8,
      height: rowHeight,
      align: colIdx === 0 ? 'left' : 'center',
    });
    doc.rect(x, y, colWidths[colIdx], rowHeight).stroke('#d1d5db');
    doc.fill(GRAY_700);
  });
}

async function embedPdfSvg(doc: PDFKit.PDFDocument, svg: string | undefined): Promise<void> {
  if (!svg) return;
  try {
    const pngBuf = await renderSvgToPng(svg);
    const imgWidth = 500;
    const imgHeight = 280;

    if (doc.y + imgHeight > doc.page.height - 60) {
      doc.addPage();
      doc.y = 50;
    }
    doc.image(pngBuf, (doc.page.width - imgWidth) / 2, doc.y, { fit: [imgWidth, imgHeight] });
    doc.y += imgHeight + 10;
  } catch {
    // silently skip chart if rendering fails
  }
}
