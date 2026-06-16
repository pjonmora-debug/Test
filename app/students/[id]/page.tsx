'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, Badge, Button } from '@/components/ui';
import { ArrowLeft, FileText, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import Link from 'next/link';

const STATUS_COLORS: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'default'> = {
  active: 'warning',
  closed: 'success',
  en_seguimiento: 'info',
};

export default function StudentDetailPage() {
  const params = useParams();
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/students/${params.id}`);
        if (res.ok) setStudent(await res.json());
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin h-8 w-8 border-4 border-brand-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!student) {
    return <p className="text-center py-20 text-gray-500">Estudiante no encontrado</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/students" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{student.firstName} {student.lastName}</h1>
          <p className="text-sm text-gray-500">
            {student.runIdentifier && `RUN: ${student.runIdentifier} · `}
            {student.courseCode} · {student.cycle || 'Media'}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm">
            <FileText className="h-4 w-4" />
            Informe
          </Button>
          <Button size="sm">Nuevo Caso</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Datos Personales" className="lg:col-span-1">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">RUN</dt><dd>{student.runIdentifier || '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Código interno</dt><dd>{student.internalCode || '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Curso</dt><dd>{student.courseCode}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Ciclo</dt><dd>{student.cycle || '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Estado</dt><dd><Badge variant={student.enrollmentStatus === 'active' ? 'success' : 'default'}>{student.enrollmentStatus === 'active' ? 'Activo' : 'Inactivo'}</Badge></dd></div>
          </dl>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Card title="Resumen">
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center"><p className="text-2xl font-bold text-brand-600">{student.cases?.length || 0}</p><p className="text-xs text-gray-500">Casos totales</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-yellow-600">{student.cases?.filter((c: any) => c.caseStatus === 'active').length || 0}</p><p className="text-xs text-gray-500">Activos</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-green-600">{student.cases?.filter((c: any) => c.caseStatus === 'closed').length || 0}</p><p className="text-xs text-gray-500">Cerrados</p></div>
              <div className="text-center"><p className="text-2xl font-bold text-red-600">{student.cases?.reduce((acc: number, c: any) => acc + (c.protocols?.length || 0), 0) || 0}</p><p className="text-xs text-gray-500">Protocolos</p></div>
            </div>
          </Card>

          <Card title="Historial de Casos">
            {student.cases?.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">Sin casos registrados</p>
            ) : (
              <div className="space-y-4">
                {student.cases?.map((caso: any) => (
                  <div key={caso.id} className="border border-gray-200 rounded-lg p-4 hover:border-brand-300 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <Link href={`/cases/${caso.id}`} className="font-medium text-brand-700 hover:underline">
                          Caso #{caso.id.slice(0, 8)}
                        </Link>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Abierto: {new Date(caso.openedAt).toLocaleDateString('es-CL')}
                          {caso.closedAt && ` · Cerrado: ${new Date(caso.closedAt).toLocaleDateString('es-CL')}`}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant={STATUS_COLORS[caso.caseStatus] || 'default'}>
                          {caso.caseStatus === 'active' ? 'Activo' : caso.caseStatus === 'closed' ? 'Cerrado' : caso.caseStatus}
                        </Badge>
                        {caso.priorityLevel && (
                          <Badge variant={caso.priorityLevel === 'ALTA' ? 'danger' : caso.priorityLevel === 'BAJA' ? 'info' : 'warning'}>
                            {caso.priorityLevel}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 line-clamp-2">{caso.originalReason}</p>
                    {caso.normalizedReason && (
                      <div className="mt-2">
                        <Badge variant="info">{caso.normalizedReason}</Badge>
                      </div>
                    )}
                    <div className="mt-2 flex gap-4 text-xs text-gray-500">
                      <span>{caso.actions?.length || 0} acciones</span>
                      <span>{caso.protocols?.length || 0} protocolos</span>
                      <span>{caso.followups?.length || 0} seguimientos</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
