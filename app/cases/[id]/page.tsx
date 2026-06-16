'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card, Badge, Button } from '@/components/ui';
import { ArrowLeft, Plus } from 'lucide-react';

export default function CaseDetailPage() {
  const params = useParams();
  const [caseData, setCaseData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/cases/${params.id}`);
        if (res.ok) setCaseData(await res.json());
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.id]);

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin h-8 w-8 border-4 border-brand-600 border-t-transparent rounded-full" /></div>;
  if (!caseData) return <p className="text-center py-20 text-gray-500">Caso no encontrado</p>;

  const { student, actions, protocols, followups, responsible } = caseData;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/cases" className="text-gray-400 hover:text-gray-600"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Caso de {student?.firstName} {student?.lastName}
          </h1>
          <p className="text-sm text-gray-500">{student?.courseCode} · {new Date(caseData.openedAt).toLocaleDateString('es-CL')}</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="secondary"><Plus className="h-4 w-4" />Acción</Button>
          <Button size="sm" variant="secondary"><Plus className="h-4 w-4" />Seguimiento</Button>
          <Button size="sm">Protocolo</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card title="Motivo Original" subtitle="Texto narrativo conservado como evidencia">
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{caseData.originalReason}</p>
          </Card>

          {actions && actions.length > 0 && (
            <Card title="Acciones Realizadas">
              <div className="space-y-3">
                {actions.map((a: any) => (
                  <div key={a.id} className="border-l-4 border-brand-400 pl-3 py-2">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="info">{a.actionType}</Badge>
                      <span className="text-xs text-gray-500">{new Date(a.actionDate).toLocaleDateString('es-CL')}</span>
                      {a.actorRole && <span className="text-xs text-gray-400">por {a.actorRole}</span>}
                    </div>
                    <p className="text-sm text-gray-700">{a.actionSummary}</p>
                    {a.outcome && <p className="text-xs text-gray-500 mt-1">Resultado: {a.outcome}</p>}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {followups && followups.length > 0 && (
            <Card title="Seguimientos y Compromisos">
              <div className="space-y-3">
                {followups.map((f: any) => (
                  <div key={f.id} className="flex items-start gap-3 border-b border-gray-100 pb-3 last:border-0">
                    <div className={`mt-1 h-2 w-2 rounded-full ${f.completionStatus === 'completed' ? 'bg-green-500' : f.dueDate && new Date(f.dueDate) < new Date() ? 'bg-red-500' : 'bg-yellow-500'}`} />
                    <div className="flex-1">
                      <p className="text-sm text-gray-700">{f.commitmentText}</p>
                      <div className="flex gap-3 mt-1 text-xs text-gray-500">
                        {f.dueDate && <span>Vence: {new Date(f.dueDate).toLocaleDateString('es-CL')}</span>}
                        {f.alertLevel && <Badge variant={f.alertLevel === 'alta' ? 'danger' : f.alertLevel === 'baja' ? 'info' : 'warning'}>{f.alertLevel}</Badge>}
                        <Badge variant={f.completionStatus === 'completed' ? 'success' : 'warning'}>{f.completionStatus}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Información del Caso">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-gray-500">Estado</dt><dd><Badge variant={caseData.caseStatus === 'closed' ? 'success' : 'warning'}>{caseData.caseStatus}</Badge></dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Prioridad</dt><dd><Badge variant={caseData.priorityLevel === 'ALTA' ? 'danger' : caseData.priorityLevel === 'BAJA' ? 'info' : 'warning'}>{caseData.priorityLevel || '—'}</Badge></dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Canal ingreso</dt><dd>{caseData.intakeChannel || '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Responsable</dt><dd>{responsible?.fullName || '—'}</dd></div>
              {caseData.motivoTipificado && <div className="flex justify-between"><dt className="text-gray-500">Motivo</dt><dd><Badge variant="info">{caseData.normalizedReason}</Badge></dd></div>}
              <div className="flex justify-between"><dt className="text-gray-500">Próximo hito</dt><dd>{caseData.nextMilestone ? new Date(caseData.nextMilestone).toLocaleDateString('es-CL') : '—'}</dd></div>
            </dl>
          </Card>

          {protocols && protocols.length > 0 && (
            <Card title="Protocolos Activados">
              <div className="space-y-3">
                {protocols.map((p: any) => (
                  <div key={p.id} className="border border-red-200 bg-red-50 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="danger">{p.protocolType}</Badge>
                      <span className="text-xs text-gray-500">{new Date(p.activatedAt).toLocaleDateString('es-CL')}</span>
                    </div>
                    <p className="text-xs text-gray-600">{p.triggerReason.substring(0, 120)}</p>
                    <p className="text-xs text-gray-500 mt-1">Estado: <Badge variant={p.protocolStatus === 'active' ? 'danger' : 'success'}>{p.protocolStatus}</Badge></p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card title="Estudiante">
            <Link href={`/students/${student?.id}`} className="text-brand-600 hover:text-brand-800 text-sm font-medium flex items-center gap-1">
              Ver ficha completa →
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
