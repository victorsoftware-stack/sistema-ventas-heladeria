# 🍨 GelatoPOS — Sistema de Ventas para Heladería

Sistema completo de **Punto de Venta (POS)**, **Inventario**, **Historial de Ventas** y **Reportes + Auditoría de Seguridad** para una heladería artesanal.

## 🚀 Stack Tecnológico

- **Frontend & Backend**: Next.js 16 (App Router) + React 19 + TypeScript 5
- **Estilos & Temas**: Tailwind CSS v4 + `next-themes` (**Luz Diurna** / **Luz Nocturna**)
- **Internacionalización**: Bilingüe en tiempo real (**Español** / **Inglés**)
- **Base de Datos**: Neon Postgres (Serverless PostgreSQL) + Drizzle ORM
- **Autenticación & RBAC**: Better Auth (`ADMIN` / `CASHIER`, cookies `HttpOnly`, `scrypt`)
- **Validación & Seguridad**: Zod (`strictObject`), CSP/HSTS, Rate Limiting, `audit_logs`, endurecimiento **OWASP Top 10**
- **Pruebas**: Vitest (Integración & OWASP Top 10) + Playwright (E2E & Responsive)

## 👥 Cuentas de Demostración

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| **Administrador (`ADMIN`)** | `admin@gelatopos.com` | `AdminGelato2026!` |
| **Cajero (`CASHIER`)** | `cajero@gelatopos.com` | `CajeroGelato2026!` |

## 🛠️ Desarrollo Local

```bash
npm install
vercel env pull .env.local --yes
npm run db:push
npm run db:seed
npm run dev
```

## 🧪 Pruebas

```bash
npm run test:integration
npm run test:e2e
npm run test:security
```

Consulta el reporte técnico de seguridad en [`docs/OWASP-SECURITY-REPORT.md`](docs/OWASP-SECURITY-REPORT.md).
