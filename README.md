# nextjs-saas-dashboard-kit

[![CI](https://github.com/canaya2002/nextjs-saas-dashboard-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/canaya2002/nextjs-saas-dashboard-kit/actions/workflows/ci.yml)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-green.svg)](LICENSE)

Plantilla de panel SaaS B2B construida con **Next.js 15 (App Router)**, **React 19**, **TypeScript estricto** y **Tailwind CSS**. Arranca en local sin base de datos externa usando un repositorio en memoria con datos semilla, y separa la capa de persistencia detrás de una interfaz limpia (`SaasRepository`) para conectar Postgres, Supabase o Stripe cuando el proyecto pase a producción.

## ¿Qué problema resuelve?

Al arrancar un producto SaaS B2B suele repetirse siempre la misma base: navegación multi-tenant, cálculo de métricas recurrentes, tabla de clientes con filtros y exportación segura, gestión de roles, llaves de API y endpoints validados. Montar eso desde cero consume días antes de escribir la lógica del negocio.

`nextjs-saas-dashboard-kit` ofrece esa base resuelta, tipada de extremo a extremo y verificada con pruebas automatizadas:

- **Sin dependencias pesadas ni bloqueos de arranque:** clonas, instalas y levantas con `npm ci && npm run dev`.
- **Lógica de dominio desacoplada de la UI:** métricas, RBAC, esquemas Zod y repositorio viven en `src/lib/` y se prueban con Vitest sin levantar el navegador.
- **Lista para conectar persistencia real:** basta implementar `SaasRepository` sobre tu base de datos y reemplazar la instancia en `getRepository()`.

> **Alcance:** incluye un simulador de rol de sesión en `/equipo` para probar la matriz RBAC sin configurar un proveedor de identidad. Antes de publicar en producción, sustituye `actorRole` por el rol verificado de tu sesión (Auth.js, Clerk, Supabase Auth o JWT propio).

## Funcionalidades

- **App Shell responsive:** barra lateral colapsable en escritorio, cajón móvil, selector de workspace multi-tenant (2 workspaces de demostración en `MXN` y `USD`), buscador rápido y cambio de tema claro/oscuro mediante variables CSS.
- **Resumen (`/`):** KPIs calculados dinámicamente (MRR, clientes activos, churn mensual, retención neta y ARPA), gráfica mensual de ingresos en SVG sin librerías externas, distribución por plan y actividad reciente.
- **Clientes (`/clientes`):** búsqueda en vivo, filtros por plan (`Starter`, `Pro`, `Enterprise`) y estado (`Activo`, `En prueba`, `Vencido`, `Cancelado`), ordenamiento por columna, paginación, modal de alta (`POST /api/customers`) y exportación a CSV con protección contra *CSV formula injection*.
- **Facturación (`/facturacion`):** plan contratado, barras de consumo de asientos y llamadas de API, cambio interactivo de plan e historial de facturas con descarga de comprobante.
- **Equipo y RBAC (`/equipo`):** matriz de permisos por rol (`owner`, `admin`, `member`, `viewer`) definida en `src/lib/rbac.ts`, invitación de integrantes y cambio de rol validado en servidor (impidiendo degradar al último propietario).
- **Configuración (`/configuracion`):** edición del workspace, validación de URL de webhook HTTPS y gestión de llaves de API (prefijo legible, secreto mostrado una sola vez, almacenamiento de hash SHA-256 y revocación).
- **API Routes validadas con Zod:**
  - `GET /api/health`
  - `GET /api/workspace` y `PATCH /api/workspace`
  - `GET /api/customers` y `POST /api/customers`
  - `GET /api/team`, `POST /api/team` y `PATCH /api/team`
  - `GET /api/keys`, `POST /api/keys` y `DELETE /api/keys`

## Instalación y uso local

Requiere Node.js 20 o superior.

```bash
git clone https://github.com/canaya2002/nextjs-saas-dashboard-kit.git
cd nextjs-saas-dashboard-kit
npm ci
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Desde la barra superior puedes alternar entre los dos workspaces de demostración (**Norte Logística** en MXN y **Taller Mérida Cloud** en USD) y comprobar que métricas, clientes, facturas, equipo y llaves cambian de forma independiente.

## Arquitectura y estructura

```text
nextjs-saas-dashboard-kit/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── customers/route.ts    # GET (filtros/orden/paginación) y POST
│   │   │   ├── health/route.ts       # GET estado del servicio
│   │   │   ├── keys/route.ts         # GET, POST (secreto único) y DELETE
│   │   │   ├── team/route.ts         # GET, POST (invitar) y PATCH (roles)
│   │   │   └── workspace/route.ts    # GET resumen/lista y PATCH ajustes/plan
│   │   ├── clientes/page.tsx
│   │   ├── configuracion/page.tsx
│   │   ├── equipo/page.tsx
│   │   ├── facturacion/page.tsx
│   │   ├── globals.css               # Variables CSS de tema claro/oscuro
│   │   ├── layout.tsx
│   │   └── page.tsx                  # Resumen y KPIs
│   ├── components/
│   │   ├── app-shell.tsx             # Sidebar colapsable + topbar + selector
│   │   ├── revenue-chart.tsx         # Gráfica SVG responsive
│   │   ├── ui-badges.tsx             # Badges y tarjetas reutilizables
│   │   └── workspace-context.tsx     # Contexto de workspace, tema y rol demo
│   └── lib/
│       ├── http.ts                   # Errores de dominio y respuestas JSON
│       ├── metrics.ts                # MRR, deltas, churn, formato y CSV seguro
│       ├── rbac.ts                   # Permisos, jerarquía de roles y guards
│       ├── schemas.ts                # Esquemas de validación Zod
│       ├── store.ts                  # Interfaz SaasRepository + memoria
│       └── types.ts                  # Tipos de dominio
├── tests/
│   ├── metrics.test.ts
│   ├── rbac.test.ts
│   ├── schemas.test.ts
│   └── store.test.ts
├── .github/workflows/ci.yml
├── package.json
├── LICENSE
└── README.md
```

## Conectar una base de datos real (Postgres / Supabase / Stripe)

Toda la lectura y escritura pasa por la interfaz `SaasRepository` en `src/lib/store.ts`. Para conectar una base de datos real sin reescribir las páginas ni las rutas de API:

1. **Define un adaptador que implemente `SaasRepository`** (por ejemplo `src/lib/postgres-store.ts` con Drizzle, Prisma o el cliente de Supabase), cambiando los métodos a `async` si tu driver lo requiere.
2. **Almacena las llaves de API solo como hash SHA-256** (tal como hace `InMemorySaasRepository`), devolviendo el secreto en claro únicamente en la respuesta de creación.
3. **Conecta autenticación real:** lee el usuario y su rol en el workspace desde tu proveedor de sesión dentro de cada Route Handler en `src/app/api/` en lugar de aceptar `actorRole` desde el cliente.
4. **Conecta Stripe (opcional):** en `PATCH /api/workspace` delega el cambio de plan a `stripe.subscriptions.update` y actualiza el estado del workspace desde el webhook de Stripe (`invoice.paid`, `customer.subscription.updated`).

## Desarrollo y verificación

```bash
npm run typecheck   # Verificación de tipos con tsc --noEmit
npm run lint        # Reglas de Next.js y TypeScript con ESLint
npm test            # Pruebas unitarias y de repositorio con Vitest
npm run build       # Compilación de producción de Next.js
```

La integración continua en GitHub Actions ejecuta estos cuatro pasos en Node.js 20 y 22 en cada push y pull request hacia `main`.

## Licencia

Distribuido bajo la licencia [MIT](LICENSE).

## Autor

Desarrollado por **Carlos Anaya Ruiz**, consultoría de software.
Sitio: [https://www.carlosanayaruiz.com](https://www.carlosanayaruiz.com)

Carlos Anaya Ruiz — fundador de la consultora de software, automatización e IA en Ciudad de México (desde mayo 2024; 40 proyectos, 25 empresas, USD 150K, más de 25,000 seguidores en redes)

Enlaces: [https://www.carlosanayaruiz.com/es/enlaces?src=gh](https://www.carlosanayaruiz.com/es/enlaces?src=gh)
