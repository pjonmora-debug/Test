'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui';
import { StatCard } from '@/components/dashboard/StatCard';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, PieChart, Pie, Cell } from 'recharts';
import { Users, AlertTriangle, FileText, Activity } from 'lucide-react';

const COLORS = ['#0c8ee6', '#22c55e', '#eab308', '#ef4444', '#a855f7', '#06b6d4'];

const MOCK_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [s, t, c, a] = await Promise.all([
          fetch(`/api/dashboard/summary?schoolId=${MOCK_SCHOOL_ID}`).then(r => r.json()),
          fetch(`/api/dashboard/timeline?schoolId=${MOCK_SCHOOL_ID}&months=6`).then(r => r.json()),
          fetch(`/api/dashboard/courses?schoolId=${MOCK_SCHOOL_ID}`).then(r => r.json()),
          fetch(`/api/dashboard/followups?schoolId=${MOCK_SCHOOL_ID}`).then(r => r.json()),
        ]);
        setSummary(s);
        setTimeline(t);
        setCourses(c);
        setAlerts(a);
      } catch (err) {
        console.error('Error loading dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-brand-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">Resumen de gestión de convivencia escolar</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Estudiantes" value={summary?.totalStudents || 0} icon={<Users className="h-6 w-6" />} />
        <StatCard title="Casos Activos" value={summary?.activeCases || 0} icon={<Activity className="h-6 w-6" />} variant="warning" />
        <StatCard title="Casos Cerrados" value={summary?.closedCases || 0} icon={<FileText className="h-6 w-6" />} variant="success" />
        <StatCard title="Alertas Vencidas" value={summary?.overdueFollowups || 0} icon={<AlertTriangle className="h-6 w-6" />} variant="danger" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Evolución Mensual" subtitle="Casos, acciones y protocolos">
          <div className="h-72">
            <ResponsiveContainer>
              <LineChart data={timeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="cases" stroke="#0c8ee6" strokeWidth={2} name="Casos" />
                <Line type="monotone" dataKey="actions" stroke="#22c55e" strokeWidth={2} name="Acciones" />
                <Line type="monotone" dataKey="protocols" stroke="#ef4444" strokeWidth={2} name="Protocolos" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Casos por Curso" subtitle="Concentración por nivel">
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={courses}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="course" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="total" fill="#0c8ee6" name="Total" radius={[4, 4, 0, 0]} />
                <Bar dataKey="active" fill="#eab308" name="Activos" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Casos por Estado" subtitle="Distribución actual">
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={summary?.casesByStatus || []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ status, count }) => `${status} (${count})`}
                >
                  {(summary?.casesByStatus || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Alertas de Seguimiento" subtitle="Compromisos vencidos">
          {alerts.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">No hay alertas vencidas</p>
          ) : (
            <div className="space-y-3">
              {alerts.slice(0, 5).map((alert: any) => (
                <div key={alert.id} className="flex items-center justify-between border-b border-gray-100 pb-2 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">{alert.studentName}</p>
                    <p className="text-xs text-gray-500 truncate">{alert.commitmentText}</p>
                  </div>
                  <div className="ml-3 flex-shrink-0 text-right">
                    <p className="text-xs font-medium text-red-600">{alert.daysOverdue} días vencido</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
