# VERSAL | MANAGER

Plataforma web multi-organización de administración empresarial, control de inventario multi-almacén, apartados y punto de venta en doble moneda (`$` USD / `Bs.` BCV), construida bajo el **Manual de Identidad Corporativa VERSAL (Edición 2.0)**.

## Características Principales

- **Multi-Organización con Aislamiento Total**: Registro independiente para **Tiendas de Ropa / Boutiques**, **Comercios Generales** y **Centros de Acopio**.
- **Visibilidad Operativa (Dashboard)**: Ventas del día (`$` / `Bs.`), balance real de caja, unidades por almacén, alertas de stock mínimo y facturación por categoría.
- **Punto de Venta (POS) en Doble Moneda**: Filtro por categoría y talla, tasa BCV editable en tiempo real, descuentos, métodos de pago (`Efectivo $`, `Pago Móvil Bs.`, `Punto de Venta`, `Zelle / Transferencia`), cálculo de vuelto y ticket térmico imprimible con logotipo monocromático oficial.
- **Apartados y Cuentas Pendientes**: Reserva inmediata de stock en base de datos, edición de artículos apartados y devolución automática al cancelar.
- **Almacén, Tallas y Kárdex**: Gestión de múltiples almacenes/sedes, entradas con calculadora automática por bulto/paquete y trazabilidad de movimientos (`ENTRADA`, `SALIDA`, `DEVOLUCIÓN`).
- **Directorio, Finanzas y Equipo**: Cartera de clientes y proveedores, libro diario de ingresos/gastos operativos, cierres parciales y definitivos de turno, y gestión de usuarios con roles (`Administrador` / `Cajero`).

## Despliegue en Vercel

1. Importa este repositorio (`enriquebrachomoreno2137-debug/versal`) en **Vercel**.
2. *(Opcional para persistencia global en la nube)*: Configura las variables de entorno `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` de tu base de datos Turso LibSQL.
3. Despliega: `vercel.json` y `api/index.js` están listos para producción.

## Acceso de Demostración Inicial

- **Usuario**: `admin`
- **Contraseña**: `admin123`
