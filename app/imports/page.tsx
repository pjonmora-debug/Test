'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { Card, Button, Badge } from '@/components/ui';
import { Upload, FileSpreadsheet, CheckCircle, AlertTriangle } from 'lucide-react';

const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';
const MOCK_USER_ID = '00000000-0000-0000-0000-000000000002';

export default function ImportsPage() {
  const [imports, setImports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [importDetail, setImportDetail] = useState<Record<string, any>>({});
  const [exceptionCounts, setExceptionCounts] = useState<Record<string, number>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { loadImports(); }, []);

  async function loadImports() {
    setLoading(true);
    try {
      const res = await fetch(`/api/imports?schoolId=${MOCK_SCHOOL_ID}`);
      if (res.ok) {
        const data = await res.json();
        setImports(data);
        data.forEach((imp: any) => {
          if (imp.status === 'classified_with_exceptions' || imp.status?.includes('exception')) {
            loadExceptionCount(imp.id);
          }
        });
      }
    } finally { setLoading(false); }
  }

  async function loadExceptionCount(importId: string) {
    try {
      const res = await fetch(`/api/imports/${importId}/exceptions`);
      if (res.ok) {
        const data = await res.json();
        const total = data.total || data.rows?.length || 0;
        setExceptionCounts(prev => ({ ...prev, [importId]: total }));
      }
    } catch {}
  }

  async function loadDetail(id: string) {
    try {
      const res = await fetch(`/api/imports/${id}`);
      if (res.ok) { const data = await res.json(); setImportDetail(prev => ({ ...prev, [id]: data })); }
    } catch {}
  }

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('schoolId', MOCK_SCHOOL_ID);
      formData.append('createdBy', MOCK_USER_ID);
      const res = await fetch('/api/imports', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        await loadImports();
        await loadDetail(data.id);
        await handleNormalize(data.id);
      }
    } finally { setUploading(false); }
  }

  async function handleNormalize(importId: string) {
    setProcessing(importId);
    try {
      await fetch(`/api/imports/${importId}/normalize`, { method: 'POST' });
      await handleClassify(importId);
    } finally { setProcessing(null); }
  }

  async function handleClassify(importId: string) {
    try {
      await fetch(`/api/imports/${importId}/classify`, { method: 'POST' });
      await loadImports();
      await loadDetail(importId);
    } catch {}
  }

  async function handleConsolidate(importId: string) {
    setProcessing(importId);
    try {
      await fetch(`/api/imports/${importId}/consolidate`, { method: 'POST' });
      await loadImports();
      await loadDetail(importId);
    } finally { setProcessing(null); }
  }

  const statusVariant = (s: string): 'success' | 'warning' | 'danger' | 'info' | 'default' => {
    if (s === 'consolidated' || s === 'classified') return 'success';
    if (s === 'consolidated_with_errors' || s === 'classified_with_exceptions') return 'warning';
    if (s?.includes('error')) return 'danger';
    if (s === 'normalized' || s === 'uploaded') return 'info';
    return 'default';
  };

  const statusLabel = (s: string): string => {
    const map: Record<string, string> = {
      uploaded: 'Subido',
      normalized: 'Normalizado',
      normalized_with_errors: 'Normalizado con errores',
      classified: 'Clasificado',
      classified_with_exceptions: 'Clasificado con excepciones',
      consolidated: 'Consolidado',
      consolidated_with_errors: 'Consolidado con errores',
    };
    return map[s] || s;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Importación de Datos</h1>
        <p className="mt-1 text-sm text-gray-500">Sube archivos Excel — todas las hojas se integran automáticamente</p>
      </div>

      <Card>
        <div className="flex items-center gap-6">
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-700">Subir archivo Excel</p>
            <p className="text-xs text-gray-500 mt-1">Formatos: .xlsx, .xls, .csv · Todas las hojas se procesan</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
          />
          <Button onClick={() => fileRef.current?.click()} loading={uploading}>
            <Upload className="h-4 w-4" />
            {uploading ? 'Subiendo...' : 'Seleccionar archivo'}
          </Button>
        </div>
      </Card>

      <Card title="Historial de Importaciones">
        {loading ? (
          <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-brand-600 border-t-transparent rounded-full" /></div>
        ) : imports.length === 0 ? (
          <p className="text-center py-8 text-gray-500">No hay importaciones registradas</p>
        ) : (
          <div className="space-y-6">
            {imports.map((imp: any) => {
              const detail = importDetail[imp.id];
              const sheets = detail?.sheetBreakdown || [];
              const canConsolidate = ['classified', 'classified_with_exceptions', 'normalized', 'normalized_with_errors'].includes(imp.status);
              const isConsolidated = ['consolidated', 'consolidated_with_errors'].includes(imp.status);

              return (
                <div key={imp.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="h-5 w-5 text-green-600" />
                      <span className="font-medium text-gray-900">{imp.sourceName}</span>
                      <Badge variant={statusVariant(imp.status)}>{statusLabel(imp.status)}</Badge>
                      <span className="text-xs text-gray-400">{new Date(imp.createdAt).toLocaleString('es-CL')}</span>
                    </div>
                    <div className="flex gap-2">
                      {canConsolidate && (
                        <Button size="sm" onClick={() => handleConsolidate(imp.id)} loading={processing === imp.id}>
                          <CheckCircle className="h-4 w-4" />
                          {processing === imp.id ? 'Procesando...' : 'Consolidar'}
                        </Button>
                      )}
                      {imp.status?.includes('exception') && (
                        <Link href={`/imports/${imp.id}/exceptions`}>
                          <Button size="sm" variant="ghost" className="bg-yellow-50 text-yellow-700 border border-yellow-300 hover:bg-yellow-100">
                            <AlertTriangle className="h-4 w-4" />
                            Excepciones
                            {exceptionCounts[imp.id] > 0 && (
                              <span className="ml-1 inline-flex items-center justify-center w-5 h-5 text-xs bg-red-100 text-red-700 rounded-full">
                                {exceptionCounts[imp.id]}
                              </span>
                            )}
                          </Button>
                        </Link>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => loadDetail(imp.id)}>
                        Ver detalle
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-4 text-sm mb-2">
                    <div><span className="text-gray-500">Filas:</span> <span className="font-medium">{imp.totalRows}</span></div>
                    <div><span className="text-gray-500">Válidas:</span> <span className="text-green-600 font-medium">{imp.validRows}</span></div>
                    <div><span className="text-gray-500">Errores:</span> <span className="text-red-600 font-medium">{imp.errorRows}</span></div>
                    <div><span className="text-gray-500">Tipo:</span> <Badge>{imp.sourceType}</Badge></div>
                  </div>

                  {sheets.length > 1 && (
                    <div className="border-t border-gray-100 pt-2 mt-2">
                      <p className="text-xs font-medium text-gray-500 mb-1">Desglose por hoja:</p>
                      <div className="flex flex-wrap gap-2">
                        {sheets.map((s: any) => (
                          <Badge key={s.sheetName} variant={s.total > 0 ? 'info' : 'default'}>
                            {s.sheetName}: {s.valid} filas
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {isConsolidated && (
                    <div className="border-t border-green-100 bg-green-50 rounded-b-lg -mx-4 -mb-4 px-4 py-2 mt-3 text-xs text-green-700">
                      ✓ Datos consolidados en estudiantes y casos. Dashboard actualizado.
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
