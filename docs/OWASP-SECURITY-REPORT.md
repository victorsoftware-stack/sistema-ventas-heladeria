# Reporte de Seguridad OWASP Top 10 — GelatoPOS

Fecha de verificación: 2026-12-16
Alcance: API REST (`/api/*`), Middleware (`src/proxy.ts`), Autenticación (`Better Auth`), Base de Datos (`Neon Postgres + Drizzle ORM`) e Interfaz Next.js 16.

## Resumen de Controles y Resultados

| Categoría OWASP | Control Implementado | Evidencia / Resultado |
| :--- | :--- | :--- |
| **A01: Broken Access Control** | Sesiones obligatorias en `proxy.ts` y `requireApiAuth()` con RBAC (`ADMIN` vs `CASHIER`). | **PASS** — Peticiones sin sesión retornan `401`; rol `CASHIER` bloqueado con `403` en `/api/products` (POST), `/api/audit`, `/api/settings` y `/api/sales/:id/void`. |
| **A02: Cryptographic Failures** | Contraseñas hasheadas con `scrypt` vía Better Auth; cookies `HttpOnly`, `SameSite=Lax`, `Secure` en producción. | **PASS** — Verificado en BD que `account.password` nunca se almacena en texto plano y las cookies incluyen `HttpOnly`. |
| **A03: Injection** | Consultas SQL 100% parametrizadas con Drizzle ORM; validación UUID estricta; sanitización XSS (`sanitizeText`) + React escaping. | **PASS** — Payloads SQLi en parámetros y etiquetas `<script>`/`<img>` rechazados (`400`) o neutralizados. |
| **A04: Insecure Design** | Cálculo monetario en centavos enteros (`pricing.ts`), validación de stock atómica (`gte(stock, qty)`), prohibición de cantidades negativas y pagos menores al total. | **PASS** — Cantidades negativas, stock insuficiente y sub-pagos rechazados (`400`/`409`). |
| **A05: Security Misconfiguration** | Cabeceras HTTP en `next.config.ts`: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`. | **PASS** — Verificadas cabeceras activas en respuesta HTTP del servidor de producción. |
| **A06: Vulnerable & Outdated Components** | Auditoría de dependencias con `npm audit --omit=dev`. | **PASS (Producción limpia)** — 0 vulnerabilidades críticas/altas en dependencias de runtime; 4 avisos moderados únicamente en herramienta de desarrollo (`drizzle-kit` → `esbuild`). |
| **A07: Identification & Auth Failures** | Rate limiting en Better Auth y en mutaciones (`/api/sales`, `/api/products`), validación de sesiones firmadas. | **PASS** — Credenciales inválidas y cookies falsificadas rechazadas (`401`). |
| **A08: Software & Data Integrity Failures** | Esquemas `z.strictObject()` que rechazan campos extra; recálculo autoritativo de precios en servidor desde Neon Postgres; `role` bloqueado en sign-up (`input: false`). | **PASS** — Payloads con `totalCents` manipulado rechazados (`400`). |
| **A09: Security Logging & Monitoring Failures** | Tabla `audit_logs` persistiendo eventos `AUTH_REQUIRED`, `RBAC_FORBIDDEN`, `SALE_CREATED`, `SALE_VOIDED`, `PRODUCT_*`, `SETTINGS_UPDATED`. | **PASS** — Eventos `DENIED` y `SUCCESS` verificados en `audit_logs` y visibles en `/reports` para `ADMIN`. |
| **A10: Server-Side Request Forgery (SSRF)** | Función `isSafeExternalUrl()` restringiendo a `https://` y bloqueando loopback, redes privadas RFC1918 y metadata cloud (`169.254.169.254`). | **PASS** — URLs internas y esquemas `file://` / `javascript:` bloqueados. |

## Comandos de Verificación

```bash
npm run test:integration   # 7/7 pruebas aprobadas
npm run test:e2e           # 1/1 flujo E2E completo (Desktop, Tablet, Mobile) aprobado
npm run test:security      # 9/9 pruebas OWASP Top 10 aprobadas
```
