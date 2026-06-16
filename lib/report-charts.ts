import { ReportUnifiedData } from './report-queries';

const CHART_WIDTH = 620;
const CHART_PADDING = 40;
const COLOR_BRAND_900 = '#0b406d';
const COLOR_BRAND_600 = '#0070c4';
const COLOR_BRAND_300 = '#7cc8fb';
const COLOR_GRAY_700 = '#4b5563';
const COLOR_GRAY_400 = '#9ca3af';
const COLOR_GRAY_100 = '#f3f4f6';
const COLOR_WHITE = '#ffffff';
const COLOR_GREEN = '#059669';
const COLOR_AMBER = '#d97706';

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function svgHeader(viewBox: string, title: string, height: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${CHART_WIDTH}" height="${height}" style="font-family:Helvetica,Arial,sans-serif">
<style>
  .title { font-size:14px; font-weight:bold; fill:${COLOR_BRAND_900}; }
  .axis-lbl { font-size:10px; fill:${COLOR_GRAY_700}; }
  .val-lbl { font-size:9px; fill:${COLOR_GRAY_700}; text-anchor:start; }
  .grid-line { stroke:${COLOR_GRAY_100}; stroke-width:1; }
  .bar-brand { fill:${COLOR_BRAND_600}; }
  .bar-brand2 { fill:${COLOR_BRAND_300}; }
  .bar-green { fill:${COLOR_GREEN}; }
  .bar-amber { fill:${COLOR_AMBER}; }
  .legend-text { font-size:9px; fill:${COLOR_GRAY_700}; }
</style>`;
}

function svgFooter(): string {
  return '</svg>';
}

function barChartHorizontal(
  items: { label: string; value: number }[],
  title: string,
  maxDisplay: number = 12
): string | null {
  if (items.length < 2) return null;
  const displayed = items.slice(0, maxDisplay);
  const totalItems = items.length;
  const maxVal = Math.max(...displayed.map(d => d.value), 1);
  const barHeight = 24;
  const gap = 8;
  const labelWidth = 180;
  const chartArea = CHART_WIDTH - CHART_PADDING * 2 - labelWidth - 10;
  const chartHeight = displayed.length * (barHeight + gap) + 10;
  const totalHeight = chartHeight + 60;
  let cols = svgHeader(`0 0 ${CHART_WIDTH} ${totalHeight}`, title, totalHeight);

  let y = 30;
  const titleLines = [title];
  if (totalItems > maxDisplay) {
    titleLines.push(`(mostrando ${maxDisplay} de ${totalItems})`);
  }
  cols += `<text x="${CHART_PADDING}" y="16" class="title">${escapeXml(titleLines[0])}</text>`;
  if (titleLines.length > 1) {
    cols += `<text x="${CHART_PADDING}" y="30" font-size="9" fill="${COLOR_GRAY_400}">${escapeXml(titleLines[1])}</text>`;
    y = 44;
  }

  displayed.forEach((item, i) => {
    const barW = Math.max((item.value / maxVal) * chartArea, 4);
    const by = y + i * (barHeight + gap);
    cols += `<rect class="grid-line" x="${CHART_PADDING}" y="${by}" width="${chartArea}" height="${barHeight}" fill="${COLOR_GRAY_100}" stroke="none"/>`;
    cols += `<rect class="bar-brand" x="${CHART_PADDING}" y="${by}" width="${barW}" height="${barHeight}" rx="3"/>`;
    cols += `<text class="axis-lbl" x="${CHART_PADDING - 6}" y="${by + barHeight / 2}" text-anchor="end" dominant-baseline="middle">${escapeXml(item.label)}</text>`;
    cols += `<text class="val-lbl" x="${CHART_PADDING + barW + 6}" y="${by + barHeight / 2}" dominant-baseline="middle">${item.value}</text>`;
  });

  cols += svgFooter();
  return cols;
}

function barChartVertical(
  items: { label: string; value: number }[],
  title: string,
  maxDisplay: number = 12
): string | null {
  if (items.length < 2) return null;
  const displayed = items.slice(0, maxDisplay);
  const totalItems = items.length;
  const maxVal = Math.max(...displayed.map(d => d.value), 1);
  const barWidth = 36;
  const gap = 12;
  const plotLeft = CHART_PADDING + 40;
  const plotWidth = displayed.length * (barWidth + gap);
  const chartWidth = Math.max(plotWidth + CHART_PADDING * 2, CHART_WIDTH);
  const chartHeight = 220;
  const totalHeight = chartHeight + 40;

  let cols = svgHeader(`0 0 ${chartWidth} ${totalHeight}`, title, totalHeight);

  cols += `<text x="${CHART_PADDING}" y="16" class="title">${escapeXml(title)}</text>`;
  if (totalItems > maxDisplay) {
    cols += `<text x="${CHART_PADDING}" y="30" font-size="9" fill="${COLOR_GRAY_400}">(mostrando ${maxDisplay} de ${totalItems})</text>`;
  }

  const baseY = 50;
  const plotHeight = 170;

  for (let i = 0; i <= 4; i++) {
    const y = baseY + plotHeight - (i / 4) * plotHeight;
    cols += `<line class="grid-line" x1="${plotLeft}" y1="${y}" x2="${plotLeft + plotWidth}" y2="${y}"/>`;
    cols += `<text class="axis-lbl" x="${plotLeft - 6}" y="${y}" text-anchor="end" dominant-baseline="middle">${Math.round((i / 4) * maxVal)}</text>`;
  }

  displayed.forEach((item, i) => {
    const bx = plotLeft + i * (barWidth + gap);
    const bh = (item.value / maxVal) * plotHeight;
    const by = baseY + plotHeight - bh;
    cols += `<rect class="bar-brand" x="${bx}" y="${by}" width="${barWidth}" height="${bh}" rx="3"/>`;
    cols += `<text class="axis-lbl" x="${bx + barWidth / 2}" y="${baseY + plotHeight + 14}" text-anchor="middle" transform="rotate(-35,${bx + barWidth / 2},${baseY + plotHeight + 14})">${escapeXml(item.label.length > 12 ? item.label.substring(0, 12) + '…' : item.label)}</text>`;
    cols += `<text class="val-lbl" x="${bx + barWidth / 2}" y="${by - 4}" text-anchor="middle" font-size="9">${item.value}</text>`;
  });

  cols += svgFooter();
  return cols;
}

function timelineChart(
  months: { month: string; cases: number; actions: number; protocols: number }[],
  maxDisplay: number = 18
): string | null {
  if (months.length < 2) return null;
  const displayed = months.slice(-maxDisplay);
  const totalMonths = months.length;
  const maxVal = Math.max(
    ...displayed.map(d => Math.max(d.cases, d.actions, d.protocols)),
    1
  );
  const pointGap = 50;
  const plotLeft = CHART_PADDING + 40;
  const plotWidth = displayed.length * pointGap;
  const chartWidth = Math.max(plotWidth + CHART_PADDING * 2, 500);
  const chartHeight = 260;
  const totalHeight = chartHeight + 50;
  const plotTop = 50;
  const plotHeight = 180;

  let cols = svgHeader(`0 0 ${chartWidth} ${totalHeight}`, '', totalHeight);
  cols += `<text x="${CHART_PADDING}" y="16" class="title">Evolución Mensual</text>`;
  if (totalMonths > maxDisplay) {
    cols += `<text x="${CHART_PADDING}" y="30" font-size="9" fill="${COLOR_GRAY_400}">(últimos ${maxDisplay} meses de ${totalMonths})</text>`;
  }

  for (let i = 0; i <= 4; i++) {
    const y = plotTop + plotHeight - (i / 4) * plotHeight;
    cols += `<line class="grid-line" x1="${plotLeft}" y1="${y}" x2="${plotLeft + plotWidth}" y2="${y}"/>`;
    cols += `<text class="axis-lbl" x="${plotLeft - 6}" y="${y}" text-anchor="end" dominant-baseline="middle">${Math.round((i / 4) * maxVal)}</text>`;
  }

  function linePath(data: number[], color: string): string {
    let d = '';
    displayed.forEach((item, i) => {
      const x = plotLeft + i * pointGap;
      const y = plotTop + plotHeight - (data[i] / maxVal) * plotHeight;
      if (i === 0) d += `M${x},${y}`;
      else d += ` L${x},${y}`;
    });
    return d;
  }

  const casesData = displayed.map(m => m.cases);
  const actionsData = displayed.map(m => m.actions);
  const protocolsData = displayed.map(m => m.protocols);

  cols += `<path d="${linePath(casesData, COLOR_BRAND_600)}" stroke="${COLOR_BRAND_600}" stroke-width="2.5" fill="none"/>`;
  cols += `<path d="${linePath(actionsData, COLOR_BRAND_300)}" stroke="${COLOR_BRAND_300}" stroke-width="2" fill="none" stroke-dasharray="4,3"/>`;
  cols += `<path d="${linePath(protocolsData, COLOR_AMBER)}" stroke="${COLOR_AMBER}" stroke-width="2" fill="none" stroke-dasharray="2,2"/>`;

  displayed.forEach((item, i) => {
    const x = plotLeft + i * pointGap;
    if (i % Math.max(1, Math.floor(displayed.length / 10)) === 0 || i === displayed.length - 1) {
      cols += `<text class="axis-lbl" x="${x}" y="${plotTop + plotHeight + 16}" text-anchor="end" transform="rotate(-45,${x},${plotTop + plotHeight + 16})">${escapeXml(item.month)}</text>`;
    }
    const cy = plotTop + plotHeight - (item.cases / maxVal) * plotHeight;
    cols += `<circle cx="${x}" cy="${cy}" r="3.5" fill="${COLOR_BRAND_600}"/>`;
  });

  const legendY = plotTop + plotHeight + 50;
  cols += `<rect x="${plotLeft}" y="${legendY}" width="10" height="10" fill="${COLOR_BRAND_600}" rx="2"/><text class="legend-text" x="${plotLeft + 16}" y="${legendY + 9}">Casos</text>`;
  cols += `<rect x="${plotLeft + 70}" y="${legendY}" width="10" height="10" fill="${COLOR_BRAND_300}" rx="2"/><text class="legend-text" x="${plotLeft + 86}" y="${legendY + 9}">Acciones</text>`;
  cols += `<rect x="${plotLeft + 160}" y="${legendY}" width="10" height="10" fill="${COLOR_AMBER}" rx="2"/><text class="legend-text" x="${plotLeft + 176}" y="${legendY + 9}">Protocolos</text>`;

  cols += svgFooter();
  return cols;
}

export interface ChartImages {
  timelineSvg?: string;
  courseSvg?: string;
  reasonSvg?: string;
  protocolSvg?: string;
}

export function generateChartSvgs(data: ReportUnifiedData): ChartImages {
  const result: ChartImages = {};

  const timelineSvg = timelineChart(data.timeline);
  if (timelineSvg) result.timelineSvg = timelineSvg;

  const courseSvg = barChartHorizontal(
    data.casesByCourse.map(c => ({ label: c.course, value: c.count })),
    'Casos por Curso'
  );
  if (courseSvg) result.courseSvg = courseSvg;

  const reasonSvg = barChartHorizontal(
    data.casesByReason.map(r => ({ label: r.reason, value: r.count })),
    'Motivos de Ingreso'
  );
  if (reasonSvg) result.reasonSvg = reasonSvg;

  if (data.casesByProtocolType && data.casesByProtocolType.length > 0) {
    const protocolSvg = barChartVertical(
      data.casesByProtocolType.map(p => ({ label: p.type, value: p.count })),
      'Protocolos por Tipo'
    );
    if (protocolSvg) result.protocolSvg = protocolSvg;
  }

  return result;
}

export async function renderSvgToPng(svg: string): Promise<Buffer> {
  const { Resvg } = await import('@resvg/resvg-js');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: CHART_WIDTH },
    background: 'rgba(255,255,255,1)',
  });
  const rendered = resvg.render();
  return rendered.asPng();
}
