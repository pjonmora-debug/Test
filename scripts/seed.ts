import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SCHOOL_ID = '00000000-0000-0000-0000-000000000001';
const USER_ID = '00000000-0000-0000-0000-000000000002';

const REASONS = [
  { code: 'DESREG_EMOCIONAL', label: 'Desregulación emocional', desc: 'Crisis emocional, llanto, desborde afectivo' },
  { code: 'ANSIEDAD', label: 'Ansiedad', desc: 'Cuadros ansiosos, crisis de pánico, nerviosismo' },
  { code: 'CONDUCTA_AUTOLESIVA', label: 'Conducta autolesiva', desc: 'Rasguños, cortes, autolesiones sin intención suicida' },
  { code: 'RIESGO_SUICIDA', label: 'Riesgo suicida', desc: 'Ideación suicida, intento, plan suicida' },
  { code: 'DIFICULTAD_RELACIONAL', label: 'Dificultad relacional', desc: 'Conflictos con pares, problemas de amistad, pololeo' },
  { code: 'ACOSO_MOLESTIA', label: 'Molestia por pares', desc: 'Comentarios ofensivos, bullying, exclusión social' },
  { code: 'DIFICULTAD_ACADEMICA', label: 'Dificultad académica', desc: 'Presión por notas, bajo rendimiento, estrés evaluativo' },
  { code: 'PROBLEMA_ADAPTACION', label: 'Problema de adaptación', desc: 'Dificultad para adaptarse al colegio o curso' },
  { code: 'DX_SALUD_MENTAL', label: 'Diagnóstico de salud mental', desc: 'T. Depresivo, T. Ansioso, TEA, TDAH' },
  { code: 'CONFLICTO_FAMILIAR', label: 'Conflicto familiar', desc: 'Problemas en el hogar, separación, violencia intrafamiliar' },
  { code: 'DUELO_PERDIDA', label: 'Duelo o pérdida', desc: 'Fallecimiento de familiar o ser querido' },
  { code: 'CONSUMO_SUSTANCIAS', label: 'Consumo de sustancias', desc: 'Consumo de alcohol, drogas o fármacos sin receta' },
  { code: 'SALUD_FISICA', label: 'Malestar físico', desc: 'Síntomas físicos sin causa orgánica aparente' },
  { code: 'VULNERACION_DERECHOS', label: 'Vulneración de derechos', desc: 'Desprotección, abandono, maltrato infantil' },
];

const ACTIONS = [
  { code: 'CONTENCION_EMOCIONAL', label: 'Contención emocional', desc: 'Acompañamiento y regulación emocional en el momento' },
  { code: 'PSICOEDUCACION', label: 'Psicoeducación', desc: 'Entrega de información y herramientas psicológicas' },
  { code: 'LLAMADO_APODERADO', label: 'Llamado a apoderado', desc: 'Contacto telefónico con apoderado para informar situación' },
  { code: 'ENTREVISTA', label: 'Entrevista personal', desc: 'Entrevista estructurada con el estudiante' },
  { code: 'ENTREVISTA_APODERADO', label: 'Entrevista con apoderado', desc: 'Reunión presencial o virtual con apoderado' },
  { code: 'DERIVACION_ENFERMERIA', label: 'Derivación a enfermería', desc: 'Derivación para evaluación de salud física' },
  { code: 'DERIVACION_PIE', label: 'Derivación a PIE', desc: 'Derivación al Programa de Integración Escolar' },
  { code: 'DERIVACION_ORIENTACION', label: 'Derivación a orientación', desc: 'Derivación al departamento de orientación vocacional' },
  { code: 'DERIVACION_RED_EXTERNA', label: 'Derivación a red externa', desc: 'Derivación a COSAM, CESFAM, OPD u otros' },
  { code: 'ACTIVACION_PROTOCOLO', label: 'Activación de protocolo', desc: 'Inicio formal de protocolo institucional' },
  { code: 'NOTIFICACION_CORREO', label: 'Notificación por correo', desc: 'Comunicación oficial vía correo electrónico' },
  { code: 'COORDINACION_DOCENTE', label: 'Coordinación con docentes', desc: 'Comunicación con profesores y equipo de aula' },
  { code: 'SEGUIMIENTO', label: 'Seguimiento programado', desc: 'Sesión de seguimiento acordada previamente' },
  { code: 'RETIRO_APODERADO', label: 'Retiro por apoderado', desc: 'Apoderado retira al estudiante de la jornada' },
  { code: 'INGRESO_ENFERMERIA', label: 'Ingreso a enfermería', desc: 'Estudiante queda en observación en enfermería' },
];

const PROTOCOLS = [
  { code: 'PROTOCOLO_RIESGO_SUICIDA', label: 'Riesgo Suicida', desc: 'Activación por ideación, intento o conducta autolesiva con intención suicida' },
  { code: 'PROTOCOLO_MALTRATO', label: 'Maltrato', desc: 'Activación por vulneración de derechos o maltrato infantil' },
  { code: 'PROTOCOLO_CONSUMO', label: 'Consumo de Sustancias', desc: 'Activación por consumo de alcohol o drogas en el establecimiento' },
  { code: 'PROTOCOLO_DESREGULACION', label: 'Desregulación Emocional', desc: 'Activación por crisis emocional que requiere intervención especializada' },
  { code: 'PROTOCOLO_ACOSO', label: 'Acoso Escolar', desc: 'Activación por denuncia de acoso escolar sistemático' },
  { code: 'PROTOCOLO_EMBARAZO', label: 'Embarazo y Maternidad', desc: 'Activación por embarazo de estudiante' },
];

const STATUSES = [
  { code: 'active', label: 'Activo', desc: 'Caso abierto y en seguimiento activo' },
  { code: 'en_seguimiento', label: 'En seguimiento', desc: 'Caso con seguimiento periódico programado' },
  { code: 'closed', label: 'Cerrado', desc: 'Caso cerrado con resolución' },
  { code: 'derived', label: 'Derivado', desc: 'Caso derivado a red externa' },
];

const STUDENTS_DATA = [
  { firstName: 'Monserrat Alejandra', lastName: 'Encina Orellano', course: 'III°B', cycle: 'III° Medio', priority: 'ALTA', pie: false },
  { firstName: 'Emiru', lastName: 'Arancibia', course: 'III°A', cycle: 'III° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Antonia', lastName: 'Canto', course: 'II°B', cycle: 'II° Medio', priority: 'ALTA', pie: true },
  { firstName: 'Esperanza', lastName: 'Reyes', course: 'II°B', cycle: 'II° Medio', priority: 'BAJA', pie: true },
  { firstName: 'Monserrat Alejandra', lastName: 'Jara Sandoval', course: 'III°A', cycle: 'III° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Antonia', lastName: 'Saavedra', course: 'III°B', cycle: 'III° Medio', priority: 'ALTA', pie: false },
  { firstName: 'Scarleth', lastName: 'Perez', course: 'IV°B', cycle: 'IV° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Constanza', lastName: 'Lopez', course: 'I°B', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Maite', lastName: 'Arias', course: 'I°A', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Antonella', lastName: 'Valenzuela', course: 'I°A', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Emilia', lastName: 'Diaz', course: 'II°A', cycle: 'II° Medio', priority: 'ALTA', pie: false },
  { firstName: 'Christopher', lastName: 'Nuñez', course: 'I°B', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Maura', lastName: 'Martinez', course: 'I°B', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Natalia', lastName: 'Nuñez', course: 'I°B', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Martina', lastName: 'Villalobos', course: 'IV°A', cycle: 'IV° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Camila', lastName: 'Muñoz', course: 'IV°B', cycle: 'IV° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Antonella', lastName: 'Rivas', course: 'IV°A', cycle: 'IV° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Martina', lastName: 'Zapata', course: 'II°A', cycle: 'II° Medio', priority: 'ALTA', pie: false },
  { firstName: 'Amaya', lastName: 'Becerra', course: 'II°A', cycle: 'II° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Aurora', lastName: 'Vasquez', course: 'II°B', cycle: 'II° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Gabriela', lastName: 'Rivera', course: 'I°A', cycle: 'I° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Javiera', lastName: 'Ortega', course: 'II°B', cycle: 'II° Medio', priority: 'BAJA', pie: false },
  { firstName: 'Valentina', lastName: 'Hermosilla', course: 'II°B', cycle: 'II° Medio', priority: 'BAJA', pie: false },
];

async function main() {
  console.log('🧹 Limpiando base de datos...');
  await prisma.followup.deleteMany();
  await prisma.protocol.deleteMany();
  await prisma.action.deleteMany();
  await prisma.case.deleteMany();
  await prisma.importRow.deleteMany();
  await prisma.import.deleteMany();
  await prisma.student.deleteMany();
  await prisma.catalog.deleteMany();
  await prisma.reportRun.deleteMany();
  await prisma.user.deleteMany();
  await prisma.school.deleteMany();

  console.log('🏫 Creando colegio...');
  await prisma.school.create({
    data: { id: SCHOOL_ID, name: 'Colegio Experimental de Prueba' },
  });

  console.log('👤 Creando usuario...');
  await prisma.user.create({
    data: {
      id: USER_ID,
      schoolId: SCHOOL_ID,
      fullName: 'María González',
      email: 'maria.gonzalez@colegio.cl',
      role: 'encargado_convivencia',
    },
  });

  console.log('📋 Creando catálogos...');
  for (const r of REASONS) {
    await prisma.catalog.create({
      data: { schoolId: SCHOOL_ID, catalogType: 'reason', code: r.code, label: r.label, description: r.desc },
    });
  }
  for (const a of ACTIONS) {
    await prisma.catalog.create({
      data: { schoolId: SCHOOL_ID, catalogType: 'action', code: a.code, label: a.label, description: a.desc },
    });
  }
  for (const p of PROTOCOLS) {
    await prisma.catalog.create({
      data: { schoolId: SCHOOL_ID, catalogType: 'protocol', code: p.code, label: p.label, description: p.desc },
    });
  }
  for (const s of STATUSES) {
    await prisma.catalog.create({
      data: { schoolId: SCHOOL_ID, catalogType: 'status', code: s.code, label: s.label, description: s.desc },
    });
  }

  console.log(`👨‍🎓 Creando ${STUDENTS_DATA.length} estudiantes...`);
  for (const s of STUDENTS_DATA) {
    await prisma.student.create({
      data: {
        schoolId: SCHOOL_ID,
        firstName: s.firstName,
        lastName: s.lastName,
        courseCode: s.course,
        cycle: s.cycle,
      },
    });
  }

  console.log('✅ Seed completado exitosamente');
  console.log(`   - 1 colegio`);
  console.log(`   - 1 usuario`);
  console.log(`   - ${REASONS.length + ACTIONS.length + PROTOCOLS.length + STATUSES.length} catálogos`);
  console.log(`   - ${STUDENTS_DATA.length} estudiantes`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
