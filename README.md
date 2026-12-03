# VERSAL | MANAGER

Plataforma web multi-organización de administración empresarial, control de inventario multi-almacén, apartados y punto de venta en doble moneda (`$` USD / `Bs.` BCV), desarrollada bajo el **Manual de Identidad Corporativa VERSAL (Edición 2.0)**.

## Despliegue Recomendado en Producción: Railway.app

Elegimos **Railway.app** (con contenedor Docker dedicado y disco SSD persistente) en lugar de plataformas *serverless* como Vercel para garantizar:
- **Respuesta instantánea 24/7** sin arranques en frío al cobrar en caja.
- **Almacenamiento SSD persistente (`/data`)** con SQLite en modo `WAL` de alta concurrencia (o conexión directa a Turso LibSQL).
- **Monitoreo automático de salud** mediante `/api/health`.

### Pasos para publicar en Railway (2 minutos)

1. Entra a [railway.app](https://railway.app) con tu cuenta de GitHub.
2. Haz clic en **New Project → Deploy from GitHub repo** y selecciona **`enriquebrachomoreno2137-debug/versal`**.
3. Railway detectará automáticamente `railway.json` y `Dockerfile`.
4. Haz clic derecho sobre el servicio creado → **Add Volume** y pon como ruta de montaje **`/data`** (así toda la base de datos queda guardada de forma permanente aunque actualices el código).
5. En **Settings → Networking**, pulsa **Generate Domain** (o conecta tu dominio propio `manager.versal.com`).

## Acceso Inicial de Prueba

- **Usuario**: `admin`
- **Contraseña**: `admin123`
