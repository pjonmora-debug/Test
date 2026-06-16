import { validateChileanDate, normalizeCourseCode } from './validators';

export interface NormalizedRow {
  studentName: string;
  firstName: string;
  lastName: string;
  courseCode: string;
  cycle: string;
  intakeChannel: string;
  date: Date | null;
  dateRaw: string;
  priorityLevel: string;
  pie: boolean;
  originalReason: string;
  actionsRaw: string;
  situation: string;
  egressDate: Date | null;
}

function detectCycle(courseCode: string): string {
  const c = courseCode.toUpperCase();
  if (c.startsWith('I') || c.startsWith('1')) return 'I° Medio';
  if (c.startsWith('II') || c.startsWith('2')) return 'II° Medio';
  if (c.startsWith('III') || c.startsWith('3')) return 'III° Medio';
  if (c.startsWith('IV') || c.startsWith('4')) return 'IV° Medio';
  return 'Media';
}

function parseName(fullRaw: string): { firstName: string; lastName: string } {
  const parts = fullRaw.trim().split(/\s+/);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  if (parts.length === 2) return { firstName: parts[0], lastName: parts[1] };
  if (parts.length === 3) return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
  return {
    firstName: parts.slice(0, 2).join(' '),
    lastName: parts.slice(2).join(' '),
  };
}

export function normalizeRow(raw: Record<string, string>): NormalizedRow {
  const nameRaw = (raw.NOMBRE || raw.nombre || raw.name || raw.Name || raw.ESTUDIANTE || raw.estudiante || raw.alumno || '').trim();
  const courseRaw = (raw.CURSO || raw.curso || raw.course || raw.NIVEL || raw.nivel || '').trim();
  const reasonRaw = (raw['MOTIVO DE INGRESO'] || raw.motivo || raw.reason || raw['MOTIVO DERIVACIÓN'] || raw['MOTIVO DERIVACION'] || raw.motivo_derivacion || '').trim();
  const actionsRaw = (raw['ACCIONES REALIZADAS'] || raw.acciones || raw.actions || raw['PROFESIONAL'] || raw.profesional || raw['PROFESIONAL DERIVANTE'] || '').trim();
  const dateRaw = (raw['FECHA INGRESO'] || raw.fecha || raw.date || raw.FECHA || raw.fecha_ingreso || '').trim();
  const situationRaw = (raw['SITUACIÓN VIGENTE PENDIENTE'] || raw.situacion || raw.situation || raw.ESTADO || raw.estado || '').trim();
  const egressRaw = (raw['EGRESO ACOMPAÑAMIENTO'] || raw.egreso || '').trim();

  let channel = 'espontaneo';
  if (raw.Derivación || raw.derivacion) channel = 'derivacion';
  if (raw.Espontáneo || raw.espontaneo) channel = 'espontaneo';
  if (raw.Otro || raw.otro) channel = 'otro';

  const priorityRaw = (raw.MEDIA || raw.prioridad || '').trim().toUpperCase();
  const priorityLevel = priorityRaw === 'ALTA' ? 'ALTA' : priorityRaw === 'BAJA' ? 'BAJA' : 'MEDIA';

  const pie = !!(raw.PIE || raw.pie || '').toString().toLowerCase().includes('x');

  const { firstName, lastName } = parseName(nameRaw);
  const courseCode = normalizeCourseCode(courseRaw);
  const cycle = detectCycle(courseCode);
  const date = validateChileanDate(dateRaw);
  const egressDate = egressRaw ? validateChileanDate(egressRaw) : null;

  return {
    studentName: nameRaw,
    firstName,
    lastName,
    courseCode,
    cycle,
    intakeChannel: channel,
    date,
    dateRaw,
    priorityLevel,
    pie,
    originalReason: reasonRaw,
    actionsRaw,
    situation: situationRaw,
    egressDate,
  };
}

export function normalizeBatch(rawRows: Record<string, string>[]): NormalizedRow[] {
  return rawRows.map(normalizeRow);
}
