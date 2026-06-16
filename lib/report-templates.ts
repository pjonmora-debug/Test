import { ReportUnifiedData } from './report-queries';

export function buildExecutiveNarrative(data: ReportUnifiedData): string {
  const { summary, casesByReason, casesByCourse, casesByPriority, timeline, appliedFilters } = data;
  const lines: string[] = [];
  const activePct = summary.totalStudents > 0
    ? ((summary.activeCases / summary.totalStudents) * 100).toFixed(1)
    : '0.0';

  const totalCases = summary.activeCases + summary.closedCases;

  lines.push(`RESUMEN EJECUTIVO`);
  lines.push(`Durante el período reportado (${appliedFilters.periodStart} al ${appliedFilters.periodEnd}), ` +
    `se registraron ${totalCases} casos en total, de los cuales ${summary.activeCases} se encuentran activos ` +
    `y ${summary.closedCases} cerrados. La carga activa representa el ${activePct}% del total de estudiantes ` +
    `(${summary.totalStudents}) de la institución.`);

  lines.push(``);
  lines.push(`SEGUIMIENTOS Y PROTOCOLOS`);
  lines.push(`Se han registrado ${summary.totalFollowups} seguimientos, de los cuales ` +
    `${summary.overdueFollowups} se encuentran vencidos. Además, se activaron ${summary.totalProtocols} ` +
    `protocolos durante el período.`);

  if (casesByReason.length > 0) {
    lines.push(``);
    lines.push(`MOTIVOS PREDOMINANTES`);
    const maxReason = casesByReason.reduce((a, b) => a.count > b.count ? a : b, casesByReason[0]);
    const reasonPct = totalCases > 0 ? ((maxReason.count / totalCases) * 100).toFixed(1) : '0.0';
    lines.push(`El motivo más frecuente de ingreso es "${maxReason.reason}" con ${maxReason.count} casos ` +
      `(${reasonPct}% del total).`);
    if (casesByReason.length >= 2) {
      const second = casesByReason[1];
      lines.push(`El segundo motivo es "${second.reason}" con ${second.count} casos.`);
    }
  }

  if (casesByCourse.length > 0) {
    lines.push(``);
    lines.push(`CONCENTRACIÓN POR CURSO`);
    const maxCourse = casesByCourse.reduce((a, b) => a.count > b.count ? a : b, casesByCourse[0]);
    lines.push(`El curso con mayor concentración de casos es "${maxCourse.course}" con ${maxCourse.count} casos.`);
    if (casesByCourse.length >= 2) {
      const second = casesByCourse[1];
      lines.push(`Le sigue "${second.course}" con ${second.count} casos.`);
    }
  }

  if (casesByPriority.length > 0) {
    lines.push(``);
    lines.push(`DISTRIBUCIÓN POR PRIORIDAD`);
    const priorityLabels: Record<string, string> = {
      alta: 'ALTA',
      media: 'MEDIA',
      baja: 'BAJA',
    };
    const highCases = casesByPriority.find(p => p.priority.toLowerCase() === 'alta');
    if (highCases) {
      const highPct = totalCases > 0 ? ((highCases.count / totalCases) * 100).toFixed(1) : '0.0';
      const label = priorityLabels[highCases.priority.toLowerCase()] || highCases.priority;
      if (parseFloat(highPct) > 50) {
        lines.push(`Predomina la prioridad ${label}, con ${highCases.count} casos (${highPct}% del total). ` +
          `Se recomienda reforzar la capacidad de respuesta institucional.`);
      } else {
        lines.push(`La prioridad ${label} representa ${highPct}% de los casos (${highCases.count} casos).`);
      }
    }
  }

  if (timeline.length >= 2) {
    lines.push(``);
    lines.push(`TENDENCIA MENSUAL`);
    const recent = timeline[timeline.length - 1];
    const previous = timeline[timeline.length - 2];
    if (recent.cases > previous.cases) {
      lines.push(`Se observa un aumento en el ingreso de casos respecto del mes anterior ` +
        `(${recent.cases} vs ${previous.cases}).`);
    } else if (recent.cases < previous.cases) {
      lines.push(`Se observa una disminución en el ingreso de casos respecto del mes anterior ` +
        `(${recent.cases} vs ${previous.cases}).`);
    } else {
      lines.push(`El ingreso de casos se mantiene estable respecto del mes anterior (${recent.cases} casos).`);
    }
  }

  if (summary.overdueFollowups > 0) {
    lines.push(``);
    lines.push(`ALERTAS`);
    const pctOverdue = summary.totalFollowups > 0
      ? ((summary.overdueFollowups / summary.totalFollowups) * 100).toFixed(1)
      : '0.0';
    lines.push(`Existen ${summary.overdueFollowups} seguimientos vencidos (${pctOverdue}% del total), ` +
      `lo que requiere atención prioritaria para retomar los compromisos pendientes.`);
  }

  if (summary.activeCases === 0 && summary.closedCases === 0) {
    lines.push(``);
    lines.push(`No se registraron casos en el período seleccionado.`);
  }

  lines.push(``);
  lines.push(`--- Fin de la interpretación ejecutiva ---`);

  return lines.join('\n');
}
