'use client';

import { useEffect, useState } from 'react';
import { Card, Button, Input, Badge, Select } from '@/components/ui';
import { Plus, Save } from 'lucide-react';

const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';

const CATALOG_TYPES = [
  { value: 'reason', label: 'Motivos' },
  { value: 'action', label: 'Acciones' },
  { value: 'protocol', label: 'Protocolos' },
  { value: 'status', label: 'Estados' },
];

export default function CatalogsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('reason');
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newDescription, setNewDescription] = useState('');

  useEffect(() => { loadCatalogs(); }, [type]);

  async function loadCatalogs() {
    setLoading(true);
    try {
      const res = await fetch(`/api/catalogs?schoolId=${MOCK_SCHOOL_ID}&type=${type}`);
      if (res.ok) setItems(await res.json());
    } finally { setLoading(false); }
  }

  async function handleCreate() {
    if (!newCode || !newLabel) return;
    try {
      await fetch('/api/catalogs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: MOCK_SCHOOL_ID,
          catalogType: type,
          code: newCode.toUpperCase().replace(/\s+/g, '_'),
          label: newLabel,
          description: newDescription || undefined,
        }),
      });
      setNewCode('');
      setNewLabel('');
      setNewDescription('');
      await loadCatalogs();
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Catálogos</h1>
        <p className="mt-1 text-sm text-gray-500">Configura motivos, acciones, protocolos y estados tipificados</p>
      </div>

      <Card>
        <div className="flex items-center gap-3">
          <div className="w-48">
            <Select label="Tipo de catálogo" options={CATALOG_TYPES} value={type} onChange={(e) => setType(e.target.value)} />
          </div>
          <div className="flex-1"><Input label="Código" placeholder="EJ: DESREG_EMOCIONAL" value={newCode} onChange={(e) => setNewCode(e.target.value)} /></div>
          <div className="flex-1"><Input label="Nombre" placeholder="Nombre del catálogo" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} /></div>
          <div className="flex-1"><Input label="Descripción" placeholder="Opcional" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} /></div>
          <Button className="mt-5" onClick={handleCreate} disabled={!newCode || !newLabel}>
            <Plus className="h-4 w-4" /> Agregar
          </Button>
        </div>
      </Card>

      <Card title={`${CATALOG_TYPES.find(t => t.value === type)?.label} (${items.length})`}>
        {loading ? (
          <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-brand-600 border-t-transparent rounded-full" /></div>
        ) : items.length === 0 ? (
          <p className="text-center py-8 text-gray-500">No hay registros en este catálogo</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">Nombre</th>
                  <th className="py-3 px-4">Descripción</th>
                  <th className="py-3 px-4">Activo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item: any) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-mono text-xs text-brand-700 font-medium">{item.code}</td>
                    <td className="py-3 px-4 font-medium text-gray-900">{item.label}</td>
                    <td className="py-3 px-4 text-gray-500">{item.description || '—'}</td>
                    <td className="py-3 px-4">
                      <Badge variant={item.isActive ? 'success' : 'default'}>{item.isActive ? 'Activo' : 'Inactivo'}</Badge>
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
