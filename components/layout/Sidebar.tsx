'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Users, Briefcase, FileText, Upload, ClipboardList,
  BarChart3, Settings,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/students', label: 'Estudiantes', icon: Users },
  { href: '/cases', label: 'Casos', icon: Briefcase },
  { href: '/imports', label: 'Importar', icon: Upload },
  { href: '/reports', label: 'Informes', icon: FileText },
  { href: '/catalogs', label: 'Catálogos', icon: ClipboardList },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-64 flex-col bg-brand-900 text-white">
      <div className="flex items-center gap-2 border-b border-brand-700 px-6 py-5">
        <BarChart3 className="h-6 w-6" />
        <span className="text-lg font-bold">ConvivIA V2</span>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand-700 text-white'
                  : 'text-brand-200 hover:bg-brand-800 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-brand-700 px-6 py-4">
        <Link
          href="/settings"
          className="flex items-center gap-3 text-sm text-brand-300 hover:text-white transition-colors"
        >
          <Settings className="h-4 w-4" />
          Configuración
        </Link>
      </div>
    </aside>
  );
}
