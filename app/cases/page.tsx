'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Input, Select, Badge, Button } from '@/components/ui';
import { Search, Plus } from 'lucide-react';

const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';
const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'closed', label: 'Cerrados' },
  { value: 'en_seguimiento', label: 'En seguimiento' },
];

export default function CasesPage() {
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('active');

  useEffect(() => {
    loadCases();
  }, [status]);

  async function loadCases() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ schoolId: MOCK_SCHOOL_ID });
      if (status) params.set('status', status);
      const res = await fetch(`/api/cases?${params.toString()}`);
      if (res.ok) setCases(await res.json());
    } finally {
      setLoading(false);
    }
  }

  const statusBadge = (s: string) => {
    const map: Record<string, [string, 'success' | 'warning' | 'danger' | 'info']> = {
      active: ['Activo', 'warning'],
      closed: ['Cerrado', 'success'],
      en_seguimiento: ['En seguimiento', 'info'],
    };
    const [label, variant] = map[s] || [s, 'default'];
    return <Badge variant={variant as any}>{label}</Badge>;
  };

  const priorityBadge = (p: string) => {
    const map: Record<string, [string, 'danger' | 'warning' | 'info']> = {
      ALTA: ['Alta', 'danger'],
      MEDIA: ['Media', 'warning'],
      BAJA: ['Baja', 'info'],
    };
    const [label, variant] = map[p] || [p, 'info'];
    return <Badge variant={variant}>{label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Casos</h1>
          <p className="mt-1 text-sm text-gray-500">Gestión de casos de convivencia</p>
        </div>
        <Button><Plus className="h-4 w-4" />Nuevo Caso</Button>
      </div>

      <Card>
        <div className="flex gap-3">
          <div className="flex-1"><Input placeholder="Buscar por estudiante, motivo..." /></div>
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} className="w-40" />
          <Button variant="secondary"><Search className="h-4 w-4" /></Button>
        </div>
      </Card>

      <Card>
        {loading ? (
          <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-brand-600 border-t-transparent rounded-full" /></div>
        ) : cases.length === 0 ? (
          <p className="text-center py-8 text-gray-500">No hay casos registrados</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Estudiante</th>
                  <th className="py-3 px-4">Curso</th>
                  <th className="py-3 px-4">Motivo</th>
                  <th className="py-3 px-4">Prioridad</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Acciones</th>
                  <th className="py-3 px-4">Apertura</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {cases.map((c: any) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium text-gray-900">{c.student?.firstName} {c.student?.lastName}</td>
                    <td className="py-3 px-4"><Badge>{c.student?.courseCode}</Badge></td>
                    <td className="py-3 px-4 max-w-xs truncate text-gray-600">{c.normalizedReason || c.originalReason?.substring(0, 60)}</td>
                    <td className="py-3 px-4">{c.priorityLevel ? priorityBadge(c.priorityLevel) : '—'}</td>
                    <td className="py-3 px-4">{statusBadge(c.caseStatus)}</td>
                    <td className="py-3 px-4 text-gray-600">{c._count?.actions || 0}</td>
                    <td className="py-3 px-4 text-gray-600">{new Date(c.openedAt).toLocaleDateString('es-CL')}</td>
                    <td className="py-3 px-4 text-right">
                      <Link href={`/cases/${c.id}`} className="text-brand-600 hover:text-brand-800 text-sm font-medium">Ver</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
