import { z } from 'zod';

const RUN_REGEX = /^\d{1,8}-[\dkK]$/;

export const studentCreateSchema = z.object({
  internalCode: z.string().max(50).optional(),
  runIdentifier: z.string().regex(RUN_REGEX, 'RUN inválido (ej: 12345678-5)').optional().or(z.literal('')),
  firstName: z.string().min(1, 'Nombre requerido').max(100),
  lastName: z.string().min(1, 'Apellido requerido').max(150),
  courseCode: z.string().min(1, 'Curso requerido').max(20),
  cycle: z.string().max(50).optional(),
  enrollmentStatus: z.enum(['active', 'inactive', 'egressed']).optional(),
});

export const caseCreateSchema = z.object({
  studentId: z.string().uuid('ID de estudiante inválido'),
  openedAt: z.string().min(1, 'Fecha requerida'),
  intakeChannel: z.string().max(50).optional(),
  originalReason: z.string().min(1, 'Motivo original requerido'),
  normalizedReason: z.string().max(150).optional(),
  priorityLevel: z.enum(['ALTA', 'MEDIA', 'BAJA']).optional(),
  responsibleUserId: z.string().uuid().optional(),
});

export const actionCreateSchema = z.object({
  actionDate: z.string().min(1, 'Fecha requerida'),
  actionType: z.string().min(1, 'Tipo de acción requerido').max(80),
  actionSummary: z.string().min(1, 'Resumen requerido'),
  actorRole: z.string().max(80).optional(),
  outcome: z.string().max(150).optional(),
});

export const protocolCreateSchema = z.object({
  protocolType: z.string().min(1, 'Tipo requerido').max(80),
  triggerReason: z.string().min(1, 'Motivo de activación requerido'),
  activatedAt: z.string().min(1, 'Fecha requerida'),
});

export const followupCreateSchema = z.object({
  commitmentText: z.string().min(1, 'Texto del compromiso requerido'),
  dueDate: z.string().optional(),
  alertLevel: z.string().max(20).optional(),
});

export const importCreateSchema = z.object({
  sourceType: z.enum(['excel', 'google_sheets']),
  sourceName: z.string().min(1).max(255),
});

export function validateRut(run: string): boolean {
  const clean = run.replace(/[^0-9kK]/g, '').toUpperCase();
  if (clean.length < 2 || clean.length > 9) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  let sum = 0;
  let mul = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const mod = 11 - (sum % 11);
  const expected = mod === 11 ? '0' : mod === 10 ? 'K' : String(mod);
  return dv === expected;
}

export function validateChileanDate(dateStr: string): Date | null {
  const patterns = [
    /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/,
    /^(\d{1,2})[./](\d{1,2})$/,
  ];
  for (const pat of patterns) {
    const m = dateStr.match(pat);
    if (m) {
      let day = parseInt(m[1]);
      let month = parseInt(m[2]) - 1;
      let year = m[3] ? parseInt(m[3]) : new Date().getFullYear();
      if (year < 100) year += 2000;
      const date = new Date(year, month, day);
      if (date.getDate() === day && date.getMonth() === month) return date;
    }
  }
  return null;
}

export function normalizeCourseCode(raw: string): string {
  const map: Record<string, string> = {
    'i°a': 'I°A', 'i°b': 'I°B', 'i°c': 'I°C',
    'ii°a': 'II°A', 'ii°b': 'II°B', 'ii°c': 'II°C',
    'iii°a': 'III°A', 'iii°b': 'III°B', 'iii°c': 'III°C',
    'iv°a': 'IV°A', 'iv°b': 'IV°B', 'iv°c': 'IV°C',
    '1°a': 'I°A', '1°b': 'I°B', '1°c': 'I°C',
    '2°a': 'II°A', '2°b': 'II°B', '2°c': 'II°C',
    '3°a': 'III°A', '3°b': 'III°B', '3°c': 'III°C',
    '4°a': 'IV°A', '4°b': 'IV°B', '4°c': 'IV°C',
    '1a': 'I°A', '1b': 'I°B', '1c': 'I°C',
    '2a': 'II°A', '2b': 'II°B', '2c': 'II°C',
    '3a': 'III°A', '3b': 'III°B', '3c': 'III°C',
    '4a': 'IV°A', '4b': 'IV°B', '4c': 'IV°C',
  };
  const key = raw.toLowerCase().replace(/\s+/g, '');
  return map[key] || raw;
}
