import prisma from './db';

export interface ReportFilters {
  schoolId: string;
  periodStart: Date;
  periodEnd: Date;
  source?: 'all' | 'imported' | 'seed';
  courseCode?: string;
  cycle?: string;
  caseStatus?: string;
}

export interface ReportUnifiedData {
  schoolName: string;
  periodStartLabel: string;
  periodEndLabel: string;
  generatedAt: string;
  summary: {
    totalStudents: number;
    activeCases: number;
    closedCases: number;
    totalFollowups: number;
    overdueFollowups: number;
    totalProtocols: number;
  };
  casesByReason: { reason: string; count: number }[];
  casesByCourse: { course: string; count: number }[];
  casesByPriority: { priority: string; count: number }[];
  casesByProtocolType: { type: string; count: number }[];
  timeline: { month: string; year: number; cases: number; actions: number; protocols: number }[];
  appliedFilters: {
    source: string;
    periodStart: string;
    periodEnd: string;
    course?: string;
    cycle?: string;
    caseStatus?: string;
  };
  generatedBy?: string;
}

function buildCaseWhere(filters: ReportFilters): Record<string, unknown> {
  const { schoolId, periodStart, periodEnd, source, courseCode, cycle, caseStatus } = filters;
  const where: Record<string, unknown> = {
    schoolId,
    openedAt: { gte: periodStart, lte: periodEnd },
  };
  if (source === 'imported') where.importRowId = { not: null };
  else if (source === 'seed') where.importRowId = null;
  if (caseStatus) where.caseStatus = caseStatus;
  if (courseCode || cycle) {
    const studentFilter: Record<string, string> = {};
    if (courseCode) studentFilter.courseCode = courseCode;
    if (cycle) studentFilter.cycle = cycle;
    where.student = studentFilter;
  }
  return where;
}

function buildProtocolCaseWhere(filters: ReportFilters): Record<string, unknown> {
  const where: Record<string, unknown> = {
    schoolId: filters.schoolId,
    openedAt: { gte: filters.periodStart, lte: filters.periodEnd },
  };
  if (filters.source === 'imported') where.importRowId = { not: null };
  else if (filters.source === 'seed') where.importRowId = null;
  if (filters.caseStatus) where.caseStatus = filters.caseStatus;
  if (filters.courseCode || filters.cycle) {
    const studentFilter: Record<string, string> = {};
    if (filters.courseCode) studentFilter.courseCode = filters.courseCode;
    if (filters.cycle) studentFilter.cycle = filters.cycle;
    where.student = studentFilter;
  }
  return where;
}

function buildStudentWhere(filters: ReportFilters, includeImportFilter: boolean): Record<string, unknown> {
  const { schoolId, courseCode, cycle, source } = filters;
  const where: Record<string, unknown> = { schoolId, enrollmentStatus: 'active' };
  if (courseCode) where.courseCode = courseCode;
  if (cycle) where.cycle = cycle;
  return where;
}

async function countStudentsWithCases(where: Record<string, unknown>): Promise<number> {
  const students = await prisma.case.findMany({
    where,
    select: { studentId: true },
    distinct: ['studentId'],
  });
  return students.length;
}

export async function fetchReportData(filters: ReportFilters): Promise<ReportUnifiedData> {
  const school = await prisma.school.findUnique({ where: { id: filters.schoolId } });
  if (!school) throw new Error('Colegio no encontrado');

  const caseWhere = buildCaseWhere(filters);
  const studentWhere = buildStudentWhere(filters, false);

  const [totalStudents, activeCases, closedCases, totalFollowups, overdueFollowups, casesByReason, casesByPriority, casesForCourse, totalProtocols, casesByProtocolType, rawCases, rawActions, rawProtocols] = await Promise.all([
    filters.source !== 'all'
      ? countStudentsWithCases(caseWhere)
      : prisma.student.count({ where: studentWhere }),
    prisma.case.count({ where: { ...caseWhere, caseStatus: 'active' } }),
    prisma.case.count({ where: { ...caseWhere, caseStatus: 'closed' } }),
    prisma.followup.count({ where: { case: caseWhere } }),
    prisma.followup.count({
      where: { case: caseWhere, completionStatus: 'pending', dueDate: { lte: new Date() } },
    }),
    prisma.case.groupBy({
      by: ['normalizedReason'],
      where: { ...caseWhere, normalizedReason: { not: null } } as any,
      _count: true,
    }).then(r => r.map(x => ({ reason: x.normalizedReason!, count: x._count }))),
    prisma.case.groupBy({
      by: ['priorityLevel'],
      where: { ...caseWhere, priorityLevel: { not: null } } as any,
      _count: true,
    }).then(r => r.map(x => ({ priority: x.priorityLevel!, count: x._count }))),
    prisma.case.findMany({
      where: caseWhere,
      include: { student: { select: { courseCode: true } } },
    }),
    prisma.protocol.count({ where: { case: buildProtocolCaseWhere(filters) } }),
    prisma.protocol.groupBy({
      by: ['protocolType'],
      where: { case: buildProtocolCaseWhere(filters) },
      _count: true,
    }).then(r => r.map(x => ({ type: x.protocolType, count: x._count }))),
    prisma.case.findMany({
      where: caseWhere,
      select: { openedAt: true },
    }),
    prisma.action.findMany({
      where: { case: caseWhere, actionDate: { gte: filters.periodStart, lte: filters.periodEnd } },
      select: { actionDate: true },
    }),
    prisma.protocol.findMany({
      where: { case: buildProtocolCaseWhere(filters), activatedAt: { gte: filters.periodStart, lte: filters.periodEnd } },
      select: { activatedAt: true },
    }),
  ]);

  const courseMap: Record<string, number> = {};
  casesForCourse.forEach(c => {
    const course = c.student.courseCode || 'S/C';
    courseMap[course] = (courseMap[course] || 0) + 1;
  });
  const casesByCourse = Object.entries(courseMap)
    .map(([course, count]) => ({ course, count }))
    .sort((a, b) => b.count - a.count);

  const monthMap: Record<string, { month: string; year: number; cases: number; actions: number; protocols: number }> = {};
  const start = new Date(filters.periodStart);
  const end = new Date(filters.periodEnd);
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor <= end) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    monthMap[key] = { month: key, year: cursor.getFullYear(), cases: 0, actions: 0, protocols: 0 };
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  rawCases.forEach(c => {
    const key = `${c.openedAt.getFullYear()}-${String(c.openedAt.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].cases++;
  });
  rawActions.forEach(a => {
    const key = `${a.actionDate.getFullYear()}-${String(a.actionDate.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].actions++;
  });
  rawProtocols.forEach(p => {
    const key = `${p.activatedAt.getFullYear()}-${String(p.activatedAt.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].protocols++;
  });

  const timeline = Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month));

  const appliedFilters: ReportUnifiedData['appliedFilters'] = {
    source: filters.source || 'all',
    periodStart: filters.periodStart.toLocaleDateString('es-CL'),
    periodEnd: filters.periodEnd.toLocaleDateString('es-CL'),
    course: filters.courseCode,
    cycle: filters.cycle,
    caseStatus: filters.caseStatus,
  };

  return {
    schoolName: school.name,
    periodStartLabel: filters.periodStart.toLocaleDateString('es-CL'),
    periodEndLabel: filters.periodEnd.toLocaleDateString('es-CL'),
    generatedAt: new Date().toLocaleString('es-CL'),
    summary: {
      totalStudents,
      activeCases,
      closedCases,
      totalFollowups,
      overdueFollowups,
      totalProtocols,
    },
    casesByReason,
    casesByCourse,
    casesByPriority,
    casesByProtocolType,
    timeline,
    appliedFilters,
  };
}
