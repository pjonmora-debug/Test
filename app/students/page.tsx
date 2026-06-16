'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Input, Select, Badge, Button } from '@/components/ui';
import { Search, Plus, User } from 'lucide-react';

const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';
const COURSES = ['I°A', 'I°B', 'II°A', 'II°B', 'III°A', 'III°B', 'IV°A', 'IV°B'];

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [course, setCourse] = useState('');

  useEffect(() => {
    loadStudents();
  }, [course]);

  async function loadStudents() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ schoolId: MOCK_SCHOOL_ID });
      if (course) params.set('course', course);
      if (search) params.set('search', search);
      const res = await fetch(`/api/students?${params.toString()}`);
      if (res.ok) setStudents(await res.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estudiantes</h1>
          <p className="mt-1 text-sm text-gray-500">Ficha única con historial completo</p>
        </div>
        <Button>
          <Plus className="h-4 w-4" />
          Nuevo Estudiante
        </Button>
      </div>

      <Card>
        <div className="flex gap-3">
          <div className="flex-1">
            <Input
              placeholder="Buscar por nombre, apellido o RUN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadStudents()}
            />
          </div>
          <Select
            options={COURSES.map(c => ({ value: c, label: c }))}
            placeholder="Todos los cursos"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="w-40"
          />
          <Button variant="secondary" onClick={loadStudents}>
            <Search className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      <Card>
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin h-6 w-6 border-2 border-brand-600 border-t-transparent rounded-full" />
          </div>
        ) : students.length === 0 ? (
          <p className="text-center py-8 text-gray-500">No se encontraron estudiantes</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Nombre</th>
                  <th className="py-3 px-4">RUN</th>
                  <th className="py-3 px-4">Curso</th>
                  <th className="py-3 px-4">Ciclo</th>
                  <th className="py-3 px-4">Casos</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.map((s: any) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-gray-400" />
                        <span className="font-medium text-gray-900">{s.firstName} {s.lastName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{s.runIdentifier || '—'}</td>
                    <td className="py-3 px-4"><Badge>{s.courseCode}</Badge></td>
                    <td className="py-3 px-4 text-gray-600">{s.cycle || '—'}</td>
                    <td className="py-3 px-4">{s._count?.cases || 0}</td>
                    <td className="py-3 px-4">
                      <Badge variant={s.enrollmentStatus === 'active' ? 'success' : 'default'}>
                        {s.enrollmentStatus === 'active' ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link href={`/students/${s.id}`} className="text-brand-600 hover:text-brand-800 text-sm font-medium">
                        Ver ficha
                      </Link>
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
