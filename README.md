# ConvivIA V2

Sistema de gestión de convivencia escolar para equipos de convivencia educativa, psicología, orientación y trabajo social en colegios de Chile.

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15 + React 19 + TypeScript + Tailwind CSS |
| Backend | Next.js API Routes + Prisma ORM |
| Base de datos | PostgreSQL |
| Charts | Recharts |
| Documentos | docx (DOCX) + pdfkit (PDF) |
| Validación | Zod |

## Requisitos

- Node.js >= 18
- PostgreSQL >= 14
- npm >= 9

## Instalación

```bash
# 1. Clonar e instalar dependencias
cd convivia-v2
npm install

# 2. Configurar entorno
cp .env.example .env
# Editar .env con los valores de tu base de datos PostgreSQL

# 3. Inicializar base de datos
npx prisma db push

# 4. Poblar datos iniciales (colegio, usuario, catálogos, estudiantes)
npm run db:seed

# 5. Iniciar servidor de desarrollo
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000)

## Variables de Entorno

| Variable | Descripción | Default |
|----------|-------------|---------|
| `DATABASE_URL` | URL de conexión PostgreSQL | `postgresql://postgres:postgres@localhost:5432/convivia_v2` |
| `NEXTAUTH_SECRET` | Secreto para sesiones | — |
| `JWT_SECRET` | Secreto para JWT | — |
| `NEXT_PUBLIC_APP_URL` | URL pública de la app | `http://localhost:3000` |

## Estructura del Proyecto

```
convivia-v2/
├── app/
│   ├── api/                    # 18 endpoints REST
│   │   ├── imports/            # POST (upload), GET (list), [id] (status)
│   │   │   ├── [id]/normalize/ # POST - normalizar fechas/cursos
│   │   │   ├── [id]/classify/  # POST - clasificar motivos/acciones
│   │   │   └── [id]/exceptions/# GET - filas ambiguas
│   │   ├── students/           # POST, GET (list), [id] (ficha única)
│   │   ├── cases/              # POST, GET (list), [id] (detalle + PATCH)
│   │   │   ├── [id]/actions/   # POST - agregar acción
│   │   │   ├── [id]/protocols/ # POST - activar protocolo
│   │   │   └── [id]/followups/ # POST - agregar seguimiento
│   │   ├── catalogs/           # GET, POST - catálogos configurables
│   │   ├── dashboard/          # summary, courses, timeline, followups
│   │   └── reports/            # GET (list), executive (POST generar)
│   ├── dashboard/              # KPIs, gráficos, alertas
│   ├── students/               # Lista + Ficha única [id]
│   ├── cases/                  # Lista + Detalle [id]
│   ├── imports/                # Subir Excel + historial
│   ├── reports/                # Generar informe DOCX/PDF
│   └── catalogs/               # CRUD de catálogos
├── components/
│   ├── ui/                     # Button, Card, Input, Select, Badge
│   ├── layout/                 # Sidebar
│   └── dashboard/              # StatCard
├── lib/
│   ├── db.ts                   # Cliente Prisma singleton
│   ├── validators.ts           # Zod schemas, RUT validation, fecha chilena
│   ├── catalog-rules.ts        # Reglas de clasificación por patrón
│   ├── normalizer.ts           # Normalización de filas Excel/CSV
│   ├── classifier.ts           # Clasificador automático por reglas
│   ├── kpis.ts                 # Cálculos de indicadores agregados
│   └── report-builder.ts       # Generación DOCX y PDF
├── prisma/
│   └── schema.prisma           # Modelo de datos (11 tablas)
└── scripts/
    └── seed.ts                 # Datos iniciales
```

## API Endpoints

### Importación
| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/api/imports` | Subir Excel o conectar Google Sheets |
| `GET` | `/api/imports/[id]` | Estado del proceso de importación |
| `POST` | `/api/imports/[id]/normalize` | Normalizar fechas, cursos, nombres |
| `POST` | `/api/imports/[id]/classify` | Clasificar motivos y acciones |
| `GET` | `/api/imports/[id]/exceptions` | Filas con clasificación insegura |

### Estudiantes
| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/students` | Listar con filtros (curso, ciclo, estado, búsqueda) |
| `POST` | `/api/students` | Crear estudiante |
| `GET` | `/api/students/[id]` | Ficha única con historial de casos |

### Casos
| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/cases` | Listar con filtros (periodo, curso, profesional, estado, motivo) |
| `POST` | `/api/cases` | Crear caso con clasificación automática |
| `GET` | `/api/cases/[id]` | Detalle completo del caso |
| `PATCH` | `/api/cases/[id]` | Actualizar prioridad, estado, responsable |
| `POST` | `/api/cases/[id]/actions` | Agregar acción |
| `POST` | `/api/cases/[id]/protocols` | Activar protocolo |
| `POST` | `/api/cases/[id]/followups` | Agregar seguimiento/compromiso |

### Catálogos
| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/catalogs` | Listar por tipo (reason, action, protocol, status) |
| `POST` | `/api/catalogs` | Crear o actualizar entrada de catálogo |

### Dashboard
| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/dashboard/summary` | KPIs resumidos del período |
| `GET` | `/api/dashboard/courses` | Concentración por curso |
| `GET` | `/api/dashboard/timeline` | Serie temporal mensual |
| `GET` | `/api/dashboard/followups` | Alertas de seguimientos vencidos |

### Reportes
| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/api/reports/executive` | Generar informe DOCX + PDF |
| `GET` | `/api/reports` | Listar informes emitidos |

## Modelo de Datos

11 tablas en PostgreSQL:

- **schools** — Establecimiento educacional
- **users** — Usuarios del sistema (roles: encargado_convivencia, psicólogo, orientador, inspector)
- **students** — Estudiantes con RUN, curso, ciclo
- **catalogs** — Catálogos configurables (motivos, acciones, protocolos, estados)
- **imports** — Lotes de importación (Excel/Google Sheets)
- **import_rows** — Filas individuales con payload original y normalizado
- **cases** — Casos de convivencia (motivo, prioridad, responsable, estado)
- **actions** — Acciones realizadas por caso
- **protocols** — Protocolos activados por caso
- **followups** — Seguimientos y compromisos
- **report_runs** — Historial de informes generados

## Reglas de Negocio

1. El texto original del registro nunca se reemplaza, solo se estructura adicionalmente (campo `originalReason`)
2. La clasificación automática asigna confianza (0-1); bajo 0.6 se marca como `exception` para revisión manual
3. El usuario puede corregir manualmente la tipificación y prioridad de cualquier caso
4. Registrar una conducta no activa automáticamente un protocolo — requiere acción explícita del usuario
5. Los catálogos son configurables por colegio (motivos, acciones, protocolos, estados)

## Licencia

Uso interno — Convivencia Escolar Chile
