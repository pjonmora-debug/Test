'use client';

import { useEffect, useState } from 'react';
import { Card, Button, Select, Input, Badge } from '@/components/ui';
import { FileText, Download, FileDown } from 'lucide-react';

const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';

const SOURCE_OPTIONS = [
  { value: 'all', label: 'Todas las fuentes' },
  { value: 'imported', label: 'Solo importados' },
  { value: 'seed', label: 'Solo semilla' },
];

const CYCLE_OPTIONS = [
  { value: '', label: 'Todos los ciclos' },
  { value: '1° ciclo', label: '1° ciclo' },
  { value: '2° ciclo', label: '2° ciclo' },
  { value: '3° ciclo', label: '3° ciclo' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'active', label: 'Activos' },
  { value: 'closed', label: 'Cerrados' },
];

export default function ReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [courses, setCourses] = useState<{ value: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [periodStart, setPeriodStart] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 1);
    return d.toISOString().split('T')[0];
  });
  const [periodEnd, setPeriodEnd] = useState(() => new Date().toISOString().split('T')[0]);
  const [source, setSource] = useState('all');
  const [courseCode, setCourseCode] = useState('');
  const [cycle, setCycle] = useState('');
  const [caseStatus, setCaseStatus] = useState('');

  useEffect(() => {
    loadReports();
    loadCourses();
  }, []);

  async function loadReports() {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?schoolId=${MOCK_SCHOOL_ID}`);
      if (res.ok) setReports(await res.json());
    } finally { setLoading(false); }
  }

  async function loadCourses() {
    try {
      const res = await fetch(`/api/reports/courses?schoolId=${MOCK_SCHOOL_ID}`);
      if (res.ok) {
        const data = await res.json();
        setCourses([{ value: '', label: 'Todos los cursos' }, ...data]);
      }
    } catch { /* ignore */ }
  }

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await fetch('/api/reports/executive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: MOCK_SCHOOL_ID,
          periodStart,
          periodEnd,
          source,
          courseCode: courseCode || undefined,
          cycle: cycle || undefined,
          caseStatus: caseStatus || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        await loadReports();
        window.open(data.docxUrl, '_blank');
      } else {
        const err = await res.json();
        alert(err.error || 'Error al generar informe');
      }
    } finally { setGenerating(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Informes Ejecutivos</h1>
        <p className="mt-1 text-sm text-gray-500">Genera informes institucionales en DOCX y PDF</p>
      </div>

      <Card title="Generar Informe" subtitle="Configura filtros y genera ambos formatos">
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-44">
              <Input label="Desde" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
            </div>
            <div className="w-44">
              <Input label="Hasta" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
            </div>
            <div className="w-44">
              <Select
                label="Fuente"
                options={SOURCE_OPTIONS}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </div>
            <div className="w-44">
              <Select
                label="Curso"
                options={courses}
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-44">
              <Select
                label="Ciclo"
                options={CYCLE_OPTIONS}
                value={cycle}
                onChange={(e) => setCycle(e.target.value)}
              />
            </div>
            <div className="w-44">
              <Select
                label="Estado del caso"
                options={STATUS_OPTIONS}
                value={caseStatus}
                onChange={(e) => setCaseStatus(e.target.value)}
              />
            </div>
            <div className="flex items-end pb-0.5">
              <Button onClick={handleGenerate} loading={generating}>
                <FileDown className="h-4 w-4" />
                {generating ? 'Generando...' : 'Generar Informe'}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Informes Emitidos">
        {loading ? (
          <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-brand-600 border-t-transparent rounded-full" /></div>
        ) : reports.length === 0 ? (
          <p className="text-center py-8 text-gray-500">No hay informes generados aún</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Período</th>
                  <th className="py-3 px-4">Filtros</th>
                  <th className="py-3 px-4">Generado por</th>
                  <th className="py-3 px-4">DOCX</th>
                  <th className="py-3 px-4">PDF</th>
                  <th className="py-3 px-4">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.map((r: any) => {
                  let filtersLabel = '';
                  try {
                    const f = JSON.parse(r.filtersJson || '{}');
                    const parts: string[] = [];
                    if (f.source && f.source !== 'all') parts.push(`src:${f.source}`);
                    if (f.courseCode) parts.push(`curso:${f.courseCode}`);
                    if (f.cycle) parts.push(`ciclo:${f.cycle}`);
                    if (f.caseStatus) parts.push(`estado:${f.caseStatus}`);
                    filtersLabel = parts.join(' | ') || 'ninguno';
                  } catch { filtersLabel = '—'; }

                  return (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4"><Badge variant="info">{r.reportType}</Badge></td>
                      <td className="py-3 px-4 text-gray-600">
                        {new Date(r.periodStart).toLocaleDateString('es-CL')} - {new Date(r.periodEnd).toLocaleDateString('es-CL')}
                      </td>
                      <td className="py-3 px-4 text-gray-500 text-xs max-w-[200px] truncate">{filtersLabel}</td>
                      <td className="py-3 px-4 text-gray-600">{r.generator?.fullName || '—'}</td>
                      <td className="py-3 px-4">
                        {r.outputDocxUrl ? (
                          <a href={r.outputDocxUrl} target="_blank" className="text-brand-600 hover:text-brand-800 flex items-center gap-1">
                            <Download className="h-3 w-3" /> DOCX
                          </a>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-4">
                        {r.outputPdfUrl ? (
                          <a href={r.outputPdfUrl} target="_blank" className="text-brand-600 hover:text-brand-800 flex items-center gap-1">
                            <FileText className="h-3 w-3" /> PDF
                          </a>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-4 text-gray-600">{new Date(r.createdAt).toLocaleDateString('es-CL')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
