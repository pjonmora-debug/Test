'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, Button, Badge } from '@/components/ui';
import { AlertTriangle } from 'lucide-react';

interface ExceptionRow {
  id: string;
  sheetName: string | null;
  rowNumber: number;
  status: string;
  rawPayload: Record<string, string> | null;
  normalizedPayload: any;
  validationErrors: string | null;
  manualOverride: boolean;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: string | null;
}

interface CatalogItem {
  code: string;
  label: string;
  catalogType: string;
}

const STATUS_BADGE: Record<string, { variant: 'danger' | 'warning' | 'success'; label: string }> = {
  exception: { variant: 'danger', label: 'Excepción' },
  reviewed: { variant: 'warning', label: 'Revisada' },
  consolidated: { variant: 'success', label: 'Consolidada' },
};

export default function ExceptionsPage() {
  const params = useParams();
  const router = useRouter();
  const importId = params.id as string;
  const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';
  const MOCK_USER_ID = '00000000-0000-0000-0000-000000000002';

  const [rows, setRows] = useState<ExceptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [importName, setImportName] = useState('');
  const [importStatus, setImportStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [reprocessing, setReprocessing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [catalogs, setCatalogs] = useState<{ reasons: CatalogItem[]; actions: CatalogItem[]; protocols: CatalogItem[] }>({
    reasons: [], actions: [], protocols: [],
  });

  const [editForms, setEditForms] = useState<Record<string, {
    reasonCode: string; actionCodes: string[]; protocolCodes: string[]; priorityLevel: string; reviewNotes: string;
  }>>({});

  const loadExceptions = useCallback(async () => {
    try {
      const [excRes, impRes, catRes] = await Promise.all([
        fetch(`/api/imports/${importId}/exceptions`),
        fetch(`/api/imports/${importId}`),
        fetch(`/api/catalogs?schoolId=${MOCK_SCHOOL_ID}`),
      ]);
      if (excRes.ok) {
        const data = await excRes.json();
        setRows(data.rows || []);
      }
      if (impRes.ok) {
        const imp = await impRes.json();
        setImportName(imp.sourceName || 'Importación');
        setImportStatus(imp.status || 'unknown');
      }
      if (catRes.ok) {
        const cats: CatalogItem[] = await catRes.json();
        setCatalogs({
          reasons: cats.filter(c => c.catalogType === 'reason'),
          actions: cats.filter(c => c.catalogType === 'action'),
          protocols: cats.filter(c => c.catalogType === 'protocol'),
        });
      }
    } catch { } finally { setLoading(false); }
  }, [importId]);

  useEffect(() => { loadExceptions(); }, [loadExceptions]);

  function initForm(row: ExceptionRow) {
    if (editForms[row.id]) return;
    const payload = row.normalizedPayload || {};
    const cls = payload.classification || {};
    const manualReview = payload.manualReview || {};
    const rCode = manualReview.reasonCode || cls.reasons?.[0]?.code || '';
    const aCodes = manualReview.actionCodes || cls.actions?.map((a: any) => a.code) || [];
    const pCodes = manualReview.protocolCodes || cls.protocols?.map((a: any) => a.code) || [];
    const prio = manualReview.priorityLevel || payload.priorityLevel || 'MEDIA';
    const notes = row.reviewNotes || manualReview.reviewNotes || '';
    setEditForms(prev => ({
      ...prev,
      [row.id]: { reasonCode: rCode, actionCodes: [...aCodes], protocolCodes: [...pCodes], priorityLevel: prio, reviewNotes: notes },
    }));
  }

  function toggleExpand(rowId: string) {
    const row = rows.find(r => r.id === rowId);
    if (row) initForm(row);
    setExpandedId(prev => prev === rowId ? null : rowId);
  }

  async function handleSave(rowId: string) {
    setSaving(rowId);
    setMessage(null);
    const form = editForms[rowId];
    const reasonCat = catalogs.reasons.find(r => r.code === form.reasonCode) || null;
    try {
      const res = await fetch(`/api/imports/${importId}/exceptions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rowId,
          reviewedBy: MOCK_USER_ID,
          reasonCode: form.reasonCode,
          reasonLabel: reasonCat?.label || form.reasonCode,
          actionCodes: form.actionCodes,
          actionLabels: form.actionCodes.map(c => catalogs.actions.find(a => a.code === c)?.label || c),
          protocolCodes: form.protocolCodes,
          protocolLabels: form.protocolCodes.map(c => catalogs.protocols.find(p => p.code === c)?.label || c),
          priorityLevel: form.priorityLevel,
          reviewNotes: form.reviewNotes,
        }),
      });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Corrección guardada. La fila pasó a estado "Revisada".' });
        await loadExceptions();
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.error || 'Error al guardar' });
      }
    } catch { setMessage({ type: 'error', text: 'Error de conexión' }); }
    finally { setSaving(null); }
  }

  async function handleReprocess() {
    setReprocessing(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/imports/${importId}/exceptions/reprocess`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setMessage({ type: 'success', text: data.message || `Reprocesadas: ${data.processed}` });
        await loadExceptions();
        setImportStatus('consolidated');
      } else {
        const err = await res.json();
        setMessage({ type: 'error', text: err.error || 'Error al reprocesar' });
      }
    } catch { setMessage({ type: 'error', text: 'Error de conexión' }); }
    finally { setReprocessing(false); }
  }

  const pendingCount = rows.filter(r => r.status === 'exception').length;
  const reviewedCount = rows.filter(r => r.status === 'reviewed').length;
  const consolidatedCount = rows.filter(r => r.status === 'consolidated').length;

  function getStudentName(row: ExceptionRow): string {
    return row.normalizedPayload?.studentName || row.rawPayload?.NOMBRE || row.rawPayload?.ESTUDIANTE || '?';
  }

  function getReasonSnippet(row: ExceptionRow): string {
    const text = row.normalizedPayload?.originalReason || row.rawPayload?.['MOTIVO DE INGRESO'] || row.rawPayload?.['MOTIVO DERIVACIÓN'] || '';
    return text.length > 120 ? text.substring(0, 120) + '...' : text;
  }

  function getSuggestedReason(row: ExceptionRow): string {
    if (row.normalizedPayload?.manualReview?.reasonLabel) return row.normalizedPayload.manualReview.reasonLabel;
    const cls = row.normalizedPayload?.classification;
    return cls?.reasons?.[0]?.label || (cls?.reasons?.length > 0 ? cls.reasons[0].label : '-');
  }

  function getSuggestedActions(row: ExceptionRow): string {
    if (row.normalizedPayload?.manualReview?.actionLabels?.length > 0) return row.normalizedPayload.manualReview.actionLabels.join(', ');
    const cls = row.normalizedPayload?.classification;
    return cls?.actions?.map((a: any) => a.label).join(', ') || '-';
  }

  function getConfidence(row: ExceptionRow): string {
    const cls = row.normalizedPayload?.classification;
    return cls?.overallConfidence ? (cls.overallConfidence * 100).toFixed(0) + '%' : '-';
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin h-8 w-8 border-2 border-brand-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/imports')} className="text-gray-400 hover:text-gray-600 transition-colors">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Bandeja de Excepciones</h1>
              <p className="text-sm text-gray-500">{importName} · {importStatus}</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Badge variant="danger">{pendingCount} pendientes</Badge>
          <Badge variant="warning">{reviewedCount} revisadas</Badge>
          <Badge variant="success">{consolidatedCount} consolidadas</Badge>
        </div>
      </div>

      {message && (
        <div className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <span className="flex-shrink-0 text-lg leading-none">{message.type === 'success' ? '✓' : '✗'}</span>
          {message.text}
        </div>
      )}

      {reviewedCount > 0 && (
        <div className="flex items-center justify-end">
          <Button onClick={handleReprocess} loading={reprocessing}>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            {reprocessing ? 'Reprocesando...' : `Reprocesar ${reviewedCount} revisada(s)`}
          </Button>
        </div>
      )}

      <Card>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-400">
            <AlertTriangle className="h-12 w-12 mb-3" />
            <p className="text-gray-500 font-medium">No hay excepciones en esta importación</p>
            <p className="text-sm mt-1">Las filas con baja confianza de clasificación aparecerán aquí para revisión manual.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {rows.map(row => {
              const isExpanded = expandedId === row.id;
              const statusInfo = STATUS_BADGE[row.status] || { variant: 'default' as const, label: row.status };
              const form = editForms[row.id];

              return (
                <div key={row.id} className={`border rounded-lg transition-colors ${row.status === 'exception' ? 'border-red-200 bg-red-50/30' : row.status === 'reviewed' ? 'border-yellow-200 bg-yellow-50/30' : 'border-green-200 bg-green-50/30'}`}>
                  <button onClick={() => toggleExpand(row.id)} className="w-full flex items-center gap-3 px-4 py-3 text-left">
                    <div className="flex-shrink-0">
                      <span className="text-gray-400 text-xs font-mono w-4 text-center">{isExpanded ? '▾' : '▸'}</span>
                    </div>
                    <div className="flex-1 grid grid-cols-12 gap-3 text-sm items-center">
                      <div className="col-span-1"><span className="font-mono text-xs text-gray-400">#{row.rowNumber}</span></div>
                      <div className="col-span-1"><Badge variant="info">{row.sheetName || '?'}</Badge></div>
                      <div className="col-span-2 font-medium text-gray-900 truncate">{getStudentName(row)}</div>
                      <div className="col-span-3 text-gray-500 truncate text-xs">{getReasonSnippet(row)}</div>
                      <div className="col-span-2 text-xs text-gray-600 truncate">{getSuggestedReason(row)}</div>
                      <div className="col-span-1 text-xs text-gray-500">{getConfidence(row)}</div>
                      <div className="col-span-2 flex justify-end">
                        <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                      </div>
                    </div>
                  </button>

                  {isExpanded && form && (
                    <div className="border-t border-gray-200 px-4 py-4 space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Motivo tipificado</label>
                          <select
                            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm bg-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                            value={form.reasonCode}
                            onChange={e => setEditForms(prev => ({ ...prev, [row.id]: { ...prev[row.id], reasonCode: e.target.value } }))}
                          >
                            <option value="">Seleccionar motivo...</option>
                            {catalogs.reasons.map(r => (
                              <option key={r.code} value={r.code}>{r.label}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Prioridad</label>
                          <select
                            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm bg-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                            value={form.priorityLevel}
                            onChange={e => setEditForms(prev => ({ ...prev, [row.id]: { ...prev[row.id], priorityLevel: e.target.value } }))}
                          >
                            <option value="BAJA">BAJA</option>
                            <option value="MEDIA">MEDIA</option>
                            <option value="ALTA">ALTA</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Acciones realizadas</label>
                        <div className="flex flex-wrap gap-2">
                          {catalogs.actions.map(a => {
                            const selected = form.actionCodes.includes(a.code);
                            return (
                              <button
                                key={a.code}
                                type="button"
                                onClick={() => {
                                  const codes = selected
                                    ? form.actionCodes.filter(c => c !== a.code)
                                    : [...form.actionCodes, a.code];
                                  setEditForms(prev => ({ ...prev, [row.id]: { ...prev[row.id], actionCodes: codes } }));
                                }}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${selected ? 'bg-brand-100 border-brand-300 text-brand-700' : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'}`}
                              >
                                {a.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Protocolos</label>
                        <div className="flex flex-wrap gap-2">
                          {catalogs.protocols.map(p => {
                            const selected = form.protocolCodes.includes(p.code);
                            return (
                              <button
                                key={p.code}
                                type="button"
                                onClick={() => {
                                  const codes = selected
                                    ? form.protocolCodes.filter(c => c !== p.code)
                                    : [...form.protocolCodes, p.code];
                                  setEditForms(prev => ({ ...prev, [row.id]: { ...prev[row.id], protocolCodes: codes } }));
                                }}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${selected ? 'bg-red-100 border-red-300 text-red-700' : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'}`}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Nota de revisión</label>
                        <textarea
                          className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm bg-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500 resize-y"
                          rows={2}
                          placeholder="Criterio aplicado en la corrección manual..."
                          value={form.reviewNotes}
                          onChange={e => setEditForms(prev => ({ ...prev, [row.id]: { ...prev[row.id], reviewNotes: e.target.value } }))}
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        {row.status !== 'consolidated' && (
                          <Button size="sm" onClick={() => handleSave(row.id)} loading={saving === row.id}>
                             <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V3" /></svg>
                            {saving === row.id ? 'Guardando...' : 'Guardar corrección'}
                          </Button>
                        )}
                        {row.status === 'consolidated' && (
                          <Badge variant="success">✓ Consolidada</Badge>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
