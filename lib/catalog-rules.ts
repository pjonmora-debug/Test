export interface RuleMatch {
  catalogType: 'reason' | 'action' | 'protocol';
  code: string;
  label: string;
  confidence: number;
}

export interface Rule {
  catalogType: 'reason' | 'action' | 'protocol';
  patterns: RegExp[];
  code: string;
  label: string;
}

const REASON_RULES: Rule[] = [
  { catalogType: 'reason', code: 'DESREG_EMOCIONAL', label: 'Desregulación emocional', patterns: [
    /desregulaci[oó]n emocional/i, /desregulad[oa] emocionalmente/i, /afectad[oa] emocionalmente/i,
    /mal emocionalmente/i, /sent[ii]ndose mal/i, /no se siente bien/i, /estado emocional/i,
  ]},
  { catalogType: 'reason', code: 'ANSIEDAD', label: 'Ansiedad', patterns: [
    /ansiedad/i, /ansios[oa]/i, /nervios[oa]/i, /angustia/i, /clotiazepam/i,
  ]},
  { catalogType: 'reason', code: 'CONDUCTA_AUTOLESIVA', label: 'Conducta autolesiva', patterns: [
    /autolesi[oó]n/i, /autolesiv[oa]/i, /lastim[oó] el brazo/i, /rasguñ[oó]/i, /se lastim[oó]/i,
  ]},
  { catalogType: 'reason', code: 'RIESGO_SUICIDA', label: 'Riesgo suicida', patterns: [
    /riesgo suicida/i, /conducta autolesiva\s*e\s*is/i, /ideaci[oó]n suicida/i, /is\b/i,
  ]},
  { catalogType: 'reason', code: 'DIFICULTAD_RELACIONAL', label: 'Dificultad relacional', patterns: [
    /dificultad(es)? relacional(es)?/i, /problemas relacionales/i, /relaci[oó]n de pololeo/i,
    /discusi[oó]n con su pareja/i, /término a una amistad/i, /problemas con.*compañer[oa]/i,
  ]},
  { catalogType: 'reason', code: 'ACOSO_MOLESTIA', label: 'Molestia por pares', patterns: [
    /molestaban/i, /molestaron/i, /comentario.*olor/i, /burl/i, /molestia/i,
  ]},
  { catalogType: 'reason', code: 'DIFICULTAD_ACADEMICA', label: 'Dificultad académica', patterns: [
    /dificultad(es)? acad[ée]mic[oa]/i, /calificaci[oó]n/i, /evaluaci[oó]n/i, /nota/i,
    /rendimiento/i, /vac[ií]os de contenido/i, /dificultades academicas/i,
  ]},
  { catalogType: 'reason', code: 'PROBLEMA_ADAPTACION', label: 'Problema de adaptación', patterns: [
    /adaptarse al colegio/i, /adaptaci[oó]n/i, /no quiere venir al colegio/i,
    /dificultad para adaptarse/i,
  ]},
  { catalogType: 'reason', code: 'DUELO_PERDIDA', label: 'Duelo o pérdida', patterns: [
    /duelo/i, /p[ée]rdida/i, /fallecimient/i,
  ]},
  { catalogType: 'reason', code: 'CONFLICTO_FAMILIAR', label: 'Conflicto familiar', patterns: [
    /conflicto familiar/i, /problemas en casa/i, /situaci[oó]n familiar/i, /familia/i,
  ]},
  { catalogType: 'reason', code: 'SALUD_FISICA', label: 'Malestar físico', patterns: [
    /malestar f[ií]sico/i, /dolor/i, /enfermer[ií]a/i, /f[ií]sicamente/i,
  ]},
  { catalogType: 'reason', code: 'DX_SALUD_MENTAL', label: 'Diagnóstico de salud mental', patterns: [
    /dx/i, /diagn[oó]stic/i, /t\. depresivo/i, /t\. ansios/i, /trastorno/i,
    /tea\b/i, /tdah/i, /depresi[oó]n/i,
  ]},
  { catalogType: 'reason', code: 'CONSUMO_SUSTANCIAS', label: 'Consumo de sustancias', patterns: [
    /consumo/i, /sustancia/i, /alcohol/i, /droga/i,
  ]},
  { catalogType: 'reason', code: 'VULNERACION_DERECHOS', label: 'Vulneración de derechos', patterns: [
    /vulneraci[oó]n/i, /desprotecci[oó]n/i, /abandono/i, /maltrato/i,
  ]},
];

const ACTION_RULES: Rule[] = [
  { catalogType: 'action', code: 'CONTENCION_EMOCIONAL', label: 'Contención emocional', patterns: [
    /contenci[oó]n emocional/i, /contiene/i, /se contiene/i, /contenci[oó]n/i,
  ]},
  { catalogType: 'action', code: 'PSICOEDUCACION', label: 'Psicoeducación', patterns: [
    /psicoeducaci[oó]n/i,
  ]},
  { catalogType: 'action', code: 'LLAMADO_APODERADO', label: 'Llamado a apoderado', patterns: [
    /llamado telef[oó]nico/i, /llama al hogar/i, /contacta con.*apoderad/i,
    /comunica que.*retir/i, /llamado.*apoderad/i, /contacto con.*apoderad/i,
  ]},
  { catalogType: 'action', code: 'DERIVACION_ENFERMERIA', label: 'Derivación a enfermería', patterns: [
    /deriva.*enfermer[ií]a/i, /derivad[oa].*enfermer/i,
  ]},
  { catalogType: 'action', code: 'DERIVACION_PIE', label: 'Derivación a PIE', patterns: [
    /deriva.*pie/i, /coord\. pie/i, /educador.*diferencial/i,
  ]},
  { catalogType: 'action', code: 'ACTIVACION_PROTOCOLO', label: 'Activación de protocolo', patterns: [
    /activa.*protocolo/i, /activaci[oó]n del protocolo/i, /se activa el protocolo/i,
  ]},
  { catalogType: 'action', code: 'NOTIFICACION_CORREO', label: 'Notificación por correo', patterns: [
    /correo/i, /email/i, /env[ií]a correo/i, /notifica.*correo/i,
  ]},
  { catalogType: 'action', code: 'ENTREVISTA', label: 'Entrevista', patterns: [
    /entrevista/i, /se entrevista/i,
  ]},
  { catalogType: 'action', code: 'DERIVACION_INSPECTORIA', label: 'Derivación a inspectoría', patterns: [
    /inspector[ií]a/i, /insp\. gral/i, /inspector/i,
  ]},
  { catalogType: 'action', code: 'COORDINACION_CICLO', label: 'Coordinación con ciclo', patterns: [
    /coordinador.*ciclo/i, /coord.*nivel/i,
  ]},
  { catalogType: 'action', code: 'SEGUIMIENTO', label: 'Seguimiento', patterns: [
    /seguimiento/i, /monitoreo/i,
  ]},
  { catalogType: 'action', code: 'RETIRO_APODERADO', label: 'Retiro por apoderado', patterns: [
    /apoderada decide retirar/i, /retirar.*jornada/i, /retirad[oa].*establecimiento/i,
    /custodia en enfermer[ií]a/i,
  ]},
];

const PROTOCOL_RULES: Rule[] = [
  { catalogType: 'protocol', code: 'PROTOCOLO_RIESGO_SUICIDA', label: 'Protocolo Riesgo Suicida', patterns: [
    /protocolo de riesgo suicida/i, /riesgo suicida/i, /autolesi[oó]n.*casa/i,
  ]},
  { catalogType: 'protocol', code: 'PROTOCOLO_MALTRATO', label: 'Protocolo Maltrato', patterns: [
    /protocolo.*maltrato/i, /vulneraci[oó]n/i,
  ]},
  { catalogType: 'protocol', code: 'PROTOCOLO_CONSUMO', label: 'Protocolo Consumo', patterns: [
    /protocolo.*consumo/i,
  ]},
  { catalogType: 'protocol', code: 'PROTOCOLO_DESREGULACION', label: 'Protocolo Desregulación Emocional', patterns: [
    /protocolo.*desregulaci[oó]n/i,
  ]},
];

export const ALL_RULES: Rule[] = [
  ...REASON_RULES,
  ...ACTION_RULES,
  ...PROTOCOL_RULES,
];

export function getRulesByType(type: 'reason' | 'action' | 'protocol'): Rule[] {
  return ALL_RULES.filter(r => r.catalogType === type);
}
