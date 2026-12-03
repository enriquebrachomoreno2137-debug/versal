import { createClient } from '@libsql/client';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

import fs from 'fs';

const DB_DIR = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : __dirname);
try {
  fs.mkdirSync(DB_DIR, { recursive: true });
} catch {}
const DB_PATH = process.env.DATABASE_PATH || join(DB_DIR, 'data.db');

let db;
let schemaReady = false;

export function hashPassword(password) {
  const salt = 'versal_manager_v1';
  return crypto.scryptSync(String(password), salt, 32).toString('hex');
}

export function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  if (storedHash.length === 64) {
    return hashPassword(password) === storedHash;
  }
  return password === storedHash;
}

function getDbUrl() {
  if (process.env.TURSO_DATABASE_URL) return process.env.TURSO_DATABASE_URL;
  if (process.env.VERCEL) return 'file:/tmp/versal_data.db';
  return `file:${DB_PATH}`;
}

function getDbAuthToken() {
  return process.env.TURSO_AUTH_TOKEN || '';
}

export function getDb() {
  if (!db) {
    const url = getDbUrl();
    const authToken = getDbAuthToken();
    db = createClient({
      url,
      ...(authToken ? { authToken } : {}),
    });
  }
  return db;
}

export async function ensureSchema() {
  if (schemaReady) return;
  const d = getDb();

  if (getDbUrl().startsWith('file:')) {
    try {
      await d.execute('PRAGMA journal_mode = WAL;');
      await d.execute('PRAGMA synchronous = NORMAL;');
      await d.execute('PRAGMA busy_timeout = 5000;');
    } catch {}
  }

  await d.execute(`
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK(type IN ('business', 'collection-center')),
      sector TEXT DEFAULT 'boutique',
      name TEXT NOT NULL,
      location TEXT DEFAULT '',
      bcv_rate REAL DEFAULT 36.50,
      categories TEXT DEFAULT '["Camisas y Blusas","Pantalones y Jeans","Vestidos","Chaquetas","Calzado","Accesorios"]',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      org_id TEXT NOT NULL,
      phone TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      org_id TEXT NOT NULL,
      org_type TEXT NOT NULL,
      org_name TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS warehouses (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      name TEXT NOT NULL,
      is_default INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      company TEXT NOT NULL,
      contact_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      category TEXT DEFAULT 'Textil',
      lead_days INTEGER DEFAULT 5,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      code TEXT DEFAULT '',
      name TEXT NOT NULL,
      size TEXT DEFAULT '',
      color TEXT DEFAULT '',
      price REAL NOT NULL,
      cost REAL DEFAULT 0,
      category TEXT DEFAULT 'General',
      min_stock INTEGER DEFAULT 5,
      supplier_id TEXT DEFAULT '',
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      warehouse_id TEXT DEFAULT 'wh_main',
      quantity REAL DEFAULT 0,
      FOREIGN KEY (org_id) REFERENCES organizations(id),
      FOREIGN KEY (product_id) REFERENCES products(id),
      UNIQUE(org_id, product_id, warehouse_id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      doc_id TEXT DEFAULT '',
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      tier TEXT DEFAULT 'Regular',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS waitlist (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      items TEXT NOT NULL,
      total_usd REAL NOT NULL,
      total_bs REAL NOT NULL,
      vendor TEXT DEFAULT '',
      warehouse_id TEXT DEFAULT 'wh_main',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      invoice_no TEXT DEFAULT '',
      customer_id TEXT DEFAULT '',
      customer_name TEXT DEFAULT '',
      items TEXT NOT NULL,
      subtotal_usd REAL DEFAULT 0,
      discount_usd REAL DEFAULT 0,
      total_usd REAL NOT NULL,
      total_bs REAL NOT NULL,
      payment_method TEXT DEFAULT 'Efectivo $',
      vendor TEXT DEFAULT '',
      warehouse_id TEXT DEFAULT 'wh_main',
      status TEXT DEFAULT 'Pagada',
      is_direct INTEGER DEFAULT 1,
      checkout_time TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS movements (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      type TEXT NOT NULL,
      product_id TEXT NOT NULL,
      warehouse_id TEXT DEFAULT 'wh_main',
      qty REAL NOT NULL,
      cost REAL DEFAULT 0,
      reference TEXT DEFAULT '',
      vendor TEXT DEFAULT '',
      date TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      tx_type TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      amount_bs REAL DEFAULT 0,
      payment_method TEXT DEFAULT 'Efectivo $',
      reference TEXT DEFAULT '',
      vendor TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  await d.execute(`
    CREATE TABLE IF NOT EXISTS closures (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      closure_type TEXT NOT NULL,
      vendor TEXT DEFAULT '',
      total_usd REAL NOT NULL,
      total_bs REAL NOT NULL,
      sales_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )
  `);

  // Seed default demo boutique organization if DB is completely empty
  const countRow = (await d.execute('SELECT COUNT(*) AS c FROM organizations')).rows[0];
  if (Number(countRow?.c || 0) === 0) {
    await seedDemoBoutique(d);
  }

  schemaReady = true;
}

async function seedDemoBoutique(d) {
  const orgId = 'versal_boutique';
  const bcv = 36.5;
  const nowIso = new Date().toISOString();

  await d.execute(
    `INSERT INTO organizations (id, type, sector, name, location, bcv_rate, categories) VALUES (?, 'business', 'boutique', ?, ?, ?, ?)`,
    [
      orgId,
      'Versal Atelier & Boutique',
      'Sucursal Principal',
      bcv,
      JSON.stringify(['Camisas y Blusas', 'Pantalones y Jeans', 'Vestidos', 'Chaquetas', 'Calzado', 'Accesorios']),
    ]
  );

  await d.execute(
    `INSERT INTO users (id, username, password, name, role, org_id, phone) VALUES (?, ?, ?, ?, 'admin', ?, ?)`,
    ['usr_admin_1', 'admin', hashPassword('admin123'), 'Enrique Bracho', orgId, '']
  );

  await d.execute(
    `INSERT INTO users (id, username, password, name, role, org_id, phone) VALUES (?, ?, ?, ?, 'cashier', ?, ?)`,
    ['usr_caja_1', 'caja1', hashPassword('caja123'), 'Valeria Gómez (Caja 1)', orgId, '']
  );

  await d.execute(
    `INSERT INTO warehouses (id, org_id, name, is_default) VALUES (?, ?, ?, 1), (?, ?, ?, 0)`,
    ['wh_main', orgId, 'Piso de Venta Principal', 'wh_depot', orgId, 'Almacén Depósito']
  );

  const suppliers = [
    ['sup_1', orgId, 'Textiles Andinos S.A.', 'Laura Méndez', '+58 412 445 8920', 'ventas@textilesandinos.com', 'Camisas y Blusas', 4],
    ['sup_2', orgId, 'Denim Studio Co.', 'Carlos Ríos', '+58 414 882 1903', 'pedidos@denimstudio.com', 'Pantalones y Jeans', 6],
    ['sup_3', orgId, 'Atelier Moda Urbana', 'Valentina Soto', '+58 424 719 3341', 'contacto@modaurbana.com', 'Vestidos y Chaquetas', 5],
  ];
  for (const s of suppliers) {
    await d.execute(
      `INSERT INTO suppliers (id, org_id, company, contact_name, phone, email, category, lead_days) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      s
    );
  }

  const customers = [
    ['cus_1', orgId, 'V-19845120', 'Mariana Castellanos', '+58 412 234 9081', 'mariana@correo.com', 'VIP'],
    ['cus_2', orgId, 'V-15782310', 'Alejandro Vargas', '+58 414 998 1122', 'alejandro@correo.com', 'Frecuente'],
    ['cus_3', orgId, 'V-24901344', 'Sofía Peñaloza', '+58 424 645 3390', 'sofia@correo.com', 'VIP'],
  ];
  for (const c of customers) {
    await d.execute(
      `INSERT INTO customers (id, org_id, doc_id, name, phone, email, tier) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      c
    );
  }

  const garments = [
    ['prd_1', 'CAM-OXF-M', 'Camisa Oxford Clásica', 'M', 'Blanco', 38.0, 17.5, 'Camisas y Blusas', 5, 'sup_1', 16, 10],
    ['prd_2', 'CAM-OXF-L', 'Camisa Oxford Clásica', 'L', 'Azul Hielo', 38.0, 17.5, 'Camisas y Blusas', 5, 'sup_1', 12, 8],
    ['prd_3', 'BLU-LIN-S', 'Blusa Lino Minimal', 'S', 'Marfil', 32.0, 14.0, 'Camisas y Blusas', 6, 'sup_1', 4, 12],
    ['prd_4', 'JEA-SLM-32', 'Jean Slim Fit Stretch', '32', 'Índigo Oscuro', 46.0, 21.0, 'Pantalones y Jeans', 6, 'sup_2', 20, 15],
    ['prd_5', 'JEA-MOM-28', 'Jean Mom Fit Tiro Alto', '28', 'Azul Claro', 44.0, 20.0, 'Pantalones y Jeans', 5, 'sup_2', 3, 6],
    ['prd_6', 'PAN-SAS-34', 'Pantalón Sastre Ejecutivo', '34', 'Negro Versal', 49.0, 22.0, 'Pantalones y Jeans', 4, 'sup_2', 11, 5],
    ['prd_7', 'VES-MID-M', 'Vestido Midi Estructurado', 'M', 'Negro', 62.0, 27.0, 'Vestidos', 4, 'sup_3', 8, 4],
    ['prd_8', 'VES-SAT-S', 'Vestido Satinado Noche', 'S', 'Azul Profundo', 68.0, 30.0, 'Vestidos', 4, 'sup_3', 2, 0],
    ['prd_9', 'CHA-BLZ-M', 'Blazer Corte Arquitectónico', 'M', 'Grafito', 82.0, 36.0, 'Chaquetas', 3, 'sup_3', 7, 4],
    ['prd_10', 'CAL-SNK-40', 'Sneakers Cuero Minimal', '40', 'Blanco Puro', 64.0, 28.5, 'Calzado', 4, 'sup_3', 9, 5],
    ['prd_11', 'ACC-CIN-U', 'Cinturón Cuero Hebilla Mate', 'Única', 'Negro', 22.0, 9.0, 'Accesorios', 5, 'sup_3', 18, 10],
  ];

  for (const [id, code, name, size, color, price, cost, cat, minSt, supId, qtyMain, qtyDepot] of garments) {
    await d.execute(
      `INSERT INTO products (id, org_id, code, name, size, color, price, cost, category, min_stock, supplier_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, orgId, code, name, size, color, price, cost, cat, minSt, supId]
    );
    await d.execute(
      `INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, 'wh_main', ?)`,
      [`inv_${id}_m`, orgId, id, qtyMain]
    );
    if (qtyDepot > 0) {
      await d.execute(
        `INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, 'wh_depot', ?)`,
        [`inv_${id}_d`, orgId, id, qtyDepot]
      );
    }
    await d.execute(
      `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date) VALUES (?, ?, 'entrada', ?, 'wh_main', ?, ?, 'Inventario inicial', 'Enrique Bracho', ?)`,
      [`mov_init_${id}`, orgId, id, qtyMain, cost, nowIso]
    );
  }

  const sale1Items = [
    { product: { id: 'prd_1', code: 'CAM-OXF-M', name: 'Camisa Oxford Clásica', size: 'M', color: 'Blanco', price: 38.0 }, quantity: 1 },
    { product: { id: 'prd_6', code: 'PAN-SAS-34', name: 'Pantalón Sastre Ejecutivo', size: '34', color: 'Negro Versal', price: 49.0 }, quantity: 1 },
  ];
  const sale2Items = [
    { product: { id: 'prd_9', code: 'CHA-BLZ-M', name: 'Blazer Corte Arquitectónico', size: 'M', color: 'Grafito', price: 82.0 }, quantity: 1 },
    { product: { id: 'prd_11', code: 'ACC-CIN-U', name: 'Cinturón Cuero Hebilla Mate', size: 'Única', color: 'Negro', price: 22.0 }, quantity: 1 },
  ];

  await d.execute(
    `INSERT INTO sales (id, org_id, invoice_no, customer_id, customer_name, items, subtotal_usd, discount_usd, total_usd, total_bs, payment_method, vendor, warehouse_id, status, is_direct, checkout_time)
     VALUES (?, ?, 'FAC-0001', 'cus_2', 'Alejandro Vargas', ?, 87.0, 0, 87.0, ?, 'Zelle / Transferencia', 'Enrique Bracho', 'wh_main', 'Pagada', 1, ?)`,
    ['sal_1', orgId, JSON.stringify(sale1Items), 87.0 * bcv, nowIso]
  );
  await d.execute(
    `INSERT INTO sales (id, org_id, invoice_no, customer_id, customer_name, items, subtotal_usd, discount_usd, total_usd, total_bs, payment_method, vendor, warehouse_id, status, is_direct, checkout_time)
     VALUES (?, ?, 'FAC-0002', 'cus_1', 'Mariana Castellanos', ?, 104.0, 0, 104.0, ?, 'Efectivo $', 'Valeria Gómez (Caja 1)', 'wh_main', 'Pagada', 1, ?)`,
    ['sal_2', orgId, JSON.stringify(sale2Items), 104.0 * bcv, nowIso]
  );

  await d.execute(
    `INSERT INTO transactions (id, org_id, tx_type, category, description, amount_usd, amount_bs, payment_method, reference, vendor, created_at)
     VALUES
     ('tx_1', ?, 'Ingreso', 'Venta POS', 'Factura FAC-0001 — Alejandro Vargas', 87.0, ?, 'Zelle / Transferencia', 'FAC-0001', 'Enrique Bracho', ?),
     ('tx_2', ?, 'Ingreso', 'Venta POS', 'Factura FAC-0002 — Mariana Castellanos', 104.0, ?, 'Efectivo $', 'FAC-0002', 'Valeria Gómez (Caja 1)', ?),
     ('tx_3', ?, 'Egreso', 'Insumos y Empaques', 'Bolsas corporativas y etiquetas tejidas', 28.0, ?, 'Efectivo $', 'GASTO-01', 'Enrique Bracho', ?)`,
    [orgId, 87.0 * bcv, nowIso, orgId, 104.0 * bcv, nowIso, orgId, 28.0 * bcv, nowIso]
  );

  const waitItems = [
    { product: { id: 'prd_7', code: 'VES-MID-M', name: 'Vestido Midi Estructurado', size: 'M', color: 'Negro', price: 62.0 }, quantity: 1 },
  ];
  await d.execute(
    `INSERT INTO waitlist (id, org_id, customer_name, items, total_usd, total_bs, vendor, warehouse_id, created_at)
     VALUES ('wait_1', ?, 'Sofía Peñaloza (Apartado)', ?, 62.0, ?, 'Valeria Gómez (Caja 1)', 'wh_main', ?)`,
    [orgId, JSON.stringify(waitItems), 62.0 * bcv, nowIso]
  );
}
