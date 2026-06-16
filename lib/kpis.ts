import prisma from './db';

export interface DashboardSummary {
  totalStudents: number;
  activeCases: number;
  closedCases: number;
  totalFollowups: number;
  overdueFollowups: number;
  totalProtocols: number;
  casesByStatus: { status: string; count: number }[];
  casesByPriority: { priority: string; count: number }[];
  casesByReason: { reason: string; count: number }[];
  casesByCourse: { course: string; count: number }[];
  recentCases: number;
  recentActions: number;
}

export interface TimelinePoint {
  month: string;
  year: number;
  cases: number;
  actions: number;
  protocols: number;
}

export interface FollowupAlert {
  id: string;
  studentName: string;
  commitmentText: string;
  dueDate: Date | null;
  alertLevel: string;
  daysOverdue: number;
}

export async function getSummary(schoolId: string, startDate?: Date, endDate?: Date, source?: 'all' | 'imported' | 'seed'): Promise<DashboardSummary> {
  const now = new Date();
  const start = startDate || new Date(now.getFullYear(), now.getMonth(), 1);
  const end = endDate || now;

  const importRowFilter = source === 'imported' ? { importRowId: { not: null } }
    : source === 'seed' ? { importRowId: null }
    : {};

  const [
    totalStudents,
    activeCases,
    closedCases,
    totalFollowups,
    overdueFollowups,
    casesByStatus,
    casesByPriority,
    casesByReason,
    casesByCourse,
    recentCases,
    recentActions,
    totalProtocols,
  ] = await Promise.all([
    prisma.student.count({ where: { schoolId, enrollmentStatus: 'active' } }),
    prisma.case.count({ where: { schoolId, caseStatus: 'active', ...importRowFilter } }),
    prisma.case.count({ where: { schoolId, caseStatus: 'closed', ...importRowFilter } }),
    prisma.followup.count({ where: { case: { schoolId, ...importRowFilter } } }),
    prisma.followup.count({
      where: {
        case: { schoolId, ...importRowFilter },
        completionStatus: 'pending',
        dueDate: { lte: now },
      },
    }),
    prisma.case.groupBy({
      by: ['caseStatus'],
      where: { schoolId, ...importRowFilter },
      _count: true,
    }).then(r => r.map(x => ({ status: x.caseStatus, count: x._count }))),
    prisma.case.groupBy({
      by: ['priorityLevel'],
      where: { schoolId, priorityLevel: { not: null }, ...importRowFilter },
      _count: true,
    }).then(r => r.map(x => ({ priority: x.priorityLevel!, count: x._count }))),
    prisma.case.groupBy({
      by: ['normalizedReason'],
      where: { schoolId, normalizedReason: { not: null }, ...importRowFilter },
      _count: true,
    }).then(r => r.map(x => ({ reason: x.normalizedReason!, count: x._count }))),
    prisma.case.findMany({
      where: { schoolId, ...importRowFilter },
      include: { student: { select: { courseCode: true } } },
    }).then(cases => {
      const counts: Record<string, number> = {};
      cases.forEach(c => {
        const course = c.student.courseCode || 'S/C';
        counts[course] = (counts[course] || 0) + 1;
      });
      return Object.entries(counts).map(([course, count]) => ({ course, count }));
    }),
    prisma.case.count({ where: { schoolId, createdAt: { gte: start }, ...importRowFilter } }),
    prisma.action.count({ where: { case: { schoolId, ...importRowFilter }, createdAt: { gte: start } } }),
    prisma.protocol.count({ where: { case: { schoolId, ...importRowFilter } } }),
  ]);

  return {
    totalStudents,
    activeCases,
    closedCases,
    totalFollowups,
    overdueFollowups,
    totalProtocols,
    casesByStatus,
    casesByPriority,
    casesByReason,
    casesByCourse,
    recentCases,
    recentActions,
  };
}

export async function getTimeline(schoolId: string, months: number = 12, source?: 'all' | 'imported' | 'seed'): Promise<TimelinePoint[]> {
  const now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);

  const importRowFilter = source === 'imported' ? { importRowId: { not: null } }
    : source === 'seed' ? { importRowId: null }
    : {};

  const cases = await prisma.case.findMany({
    where: { schoolId, ...importRowFilter },
    select: { createdAt: true },
  });
  const actions = await prisma.action.findMany({
    where: { case: { schoolId, ...importRowFilter } },
    select: { createdAt: true },
  });
  const protocols = await prisma.protocol.findMany({
    where: { case: { schoolId, ...importRowFilter } },
    select: { createdAt: true },
  });

  const monthMap: Record<string, TimelinePoint> = {};
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - months + 1 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthMap[key] = { month: key, year: d.getFullYear(), cases: 0, actions: 0, protocols: 0 };
  }

  cases.forEach(c => {
    const key = `${c.createdAt.getFullYear()}-${String(c.createdAt.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].cases++;
  });
  actions.forEach(a => {
    const key = `${a.createdAt.getFullYear()}-${String(a.createdAt.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].actions++;
  });
  protocols.forEach(p => {
    const key = `${p.createdAt.getFullYear()}-${String(p.createdAt.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].protocols++;
  });

  return Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month));
}

export async function getFollowupAlerts(schoolId: string): Promise<FollowupAlert[]> {
  const now = new Date();
  const followups = await prisma.followup.findMany({
    where: {
      case: { schoolId },
      completionStatus: 'pending',
      dueDate: { lte: now },
    },
    include: {
      case: {
        include: { student: { select: { firstName: true, lastName: true } } },
      },
    },
    orderBy: { dueDate: 'asc' },
  });

  return followups.map(f => ({
    id: f.id,
    studentName: `${f.case.student.firstName} ${f.case.student.lastName}`,
    commitmentText: f.commitmentText.substring(0, 100),
    dueDate: f.dueDate,
    alertLevel: f.alertLevel || 'media',
    daysOverdue: f.dueDate ? Math.floor((now.getTime() - f.dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0,
  }));
}

export async function getCourseConcentration(schoolId: string, source?: 'all' | 'imported' | 'seed'): Promise<{ course: string; total: number; active: number }[]> {
  const importRowFilter = source === 'imported' ? { importRowId: { not: null } }
    : source === 'seed' ? { importRowId: null }
    : {};
  const cases = await prisma.case.findMany({
    where: { schoolId, ...importRowFilter },
    include: { student: { select: { courseCode: true } } },
  });

  const map: Record<string, { total: number; active: number }> = {};
  cases.forEach(c => {
    const course = c.student.courseCode || 'S/C';
    if (!map[course]) map[course] = { total: 0, active: 0 };
    map[course].total++;
    if (c.caseStatus === 'active') map[course].active++;
  });

  return Object.entries(map)
    .map(([course, data]) => ({ course, ...data }))
    .sort((a, b) => b.total - a.total);
}
