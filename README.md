# VERSAL | MANAGER

Plataforma web multi-organización de administración empresarial, control de inventario multi-almacén, apartados y punto de venta en doble moneda (`$` USD / `Bs.` BCV), desarrollada bajo el **Manual de Identidad Corporativa VERSAL (Edición 2.0)**.

## Despliegue en Render.com

El proyecto incluye `render.yaml` listo para publicar directamente en **Render**:

1. Entra a [dashboard.render.com](https://dashboard.render.com) con tu cuenta de GitHub.
2. Haz clic en **New + → Web Service** (o **Blueprint**) y selecciona el repositorio **`enriquebrachomoreno2137-debug/versal`**.
3. Render detectará automáticamente:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `node server.js`
   - **Health Check Path**: `/api/health`
4. *(Recomendado para base de datos permanente en plan gratuito de Render)*: En **Environment Variables**, agrega `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` de una base nueva de Turso para `versal` (o agrega un **Persistent Disk** en `/data` si usas el plan Starter de Render).
5. Render te entregará automáticamente tu enlace público `https://versal-manager.onrender.com`.

## Acceso Inicial de Demostración

- **Usuario**: `admin`
- **Contraseña**: `admin123`
