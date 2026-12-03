# VERSAL | MANAGER — Guía de Arquitectura y Marca

## Stack Tecnológico (Estructura AInova Evolucionada)
- **Frontend**: React 18 + Vite 5 + `lucide-react` + Sistema de Diseño CSS Oficial VERSAL
- **Backend**: Node.js + Express 5 (`server.js` y `api/index.js` para Vercel Serverless)
- **Base de Datos**: `@libsql/client` (SQLite local `data.db` en desarrollo y Turso LibSQL en producción mediante variables de entorno `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`)

## Reglas de Identidad Corporativa VERSAL
- **Firma oficial de división**: `VERSAL | MANAGER` (archivos maestros en `/public/brand/`, prohibido deformar o sustituir).
- **Paleta oficial**: Negro Versal `#0A0A0A`, Blanco Puro `#FFFFFF`, Azul Eléctrico `#0057FF` (acento controlado <= 10 %), Azul Pulso `#4D8BFF` (texto legible sobre negro en dark mode) y grises arquitectónicos `#F4F5F7` / `#DDE1E7` / `#5A5E66`.
- **Tipografías oficiales**: `Sora` (títulos y cifras KPI con `tabular-nums`), `DM Sans` (interfaz, tablas y formularios) y `Newsreader Italic` (solo citas editoriales puntuales).

## Comandos
- `npm run dev:all` — Inicia Express (`:3001`) + Vite (`:5173`)
- `npm run build` — Compila el cliente de producción en `dist/`
- `npm start` — Ejecuta el servidor unificado en producción
