import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { getDb, ensureSchema, hashPassword, verifyPassword } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function toId(str) {
  return (
    String(str || 'org')
      .toLowerCase()
      .replace(/[áä]/g, 'a')
      .replace(/[éë]/g, 'e')
      .replace(/[íï]/g, 'i')
      .replace(/[óö]/g, 'o')
      .replace(/[úü]/g, 'u')
      .replace(/ñ/g, 'n')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') +
    '_' +
    Math.random().toString(36).slice(2, 6)
  );
}

const app = express();
app.use(cors());
app.use(express.json());

const distPath = join(__dirname, 'dist');
app.use(express.static(distPath, { maxAge: '1d', index: false }));

app.get('/api/health', async (_req, res) => {
  try {
    await ensureSchema();
    res.json({ status: 'ok', service: 'VERSAL | MANAGER', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Ensure DB schema before handling API calls
app.use('/api', async (_req, res, next) => {
  try {
    await ensureSchema();
    next();
  } catch (err) {
    console.error('Schema middleware error:', err);
    res.status(500).json({ error: 'Error inicializando base de datos' });
  }
});

// ─── Auth Endpoints ─────────────────────────────────────────────

app.post('/api/register', async (req, res) => {
  const { username, password, name, orgType = 'business', sector = 'boutique', orgName, location = '' } = req.body;
  if (!username || !password || !name || !orgName) {
    return res.status(400).json({ error: 'Todos los campos obligatorios son requeridos' });
  }
  if (String(password).length < 4) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
  }

  const db = getDb();
  const cleanUser = String(username).trim().toLowerCase();
  const existing = (await db.execute('SELECT id FROM users WHERE username = ?', [cleanUser])).rows[0];
  if (existing) {
    return res.status(400).json({ error: 'Este nombre de usuario ya está registrado' });
  }

  const orgId = toId(orgName);
  const userId = uuidv4();
  const token = uuidv4();
  const defaultCats =
    sector === 'boutique'
      ? ['Camisas y Blusas', 'Pantalones y Jeans', 'Vestidos', 'Chaquetas', 'Calzado', 'Accesorios']
      : ['General', 'Comestibles', 'Bebidas', 'Servicios'];

  try {
    await db.execute(
      `INSERT INTO organizations (id, type, sector, name, location, bcv_rate, categories) VALUES (?, ?, ?, ?, ?, 36.50, ?)`,
      [orgId, orgType === 'collection-center' ? 'collection-center' : 'business', sector, orgName.trim(), location.trim(), JSON.stringify(defaultCats)]
    );
    await db.execute(
      `INSERT INTO warehouses (id, org_id, name, is_default) VALUES (?, ?, 'Almacén Principal', 1)`,
      [`wh_${orgId}_main`, orgId]
    );
    await db.execute(
      `INSERT INTO users (id, username, password, name, role, org_id) VALUES (?, ?, ?, ?, 'admin', ?)`,
      [userId, cleanUser, hashPassword(password), name.trim(), orgId]
    );
    await db.execute(
      `INSERT INTO sessions (token, user_id, org_id, org_type, org_name, role, name) VALUES (?, ?, ?, ?, ?, 'admin', ?)`,
      [token, userId, orgId, orgType, orgName.trim(), name.trim()]
    );

    if (sector === 'boutique') {
      const sampleGarments = [
        ['CAM-001', 'Camisa Oxford Clásica', 'M', 'Blanco', 38.0, 17.5, 'Camisas y Blusas', 5, 14],
        ['JEA-002', 'Jean Slim Fit Stretch', '32', 'Índigo', 46.0, 21.0, 'Pantalones y Jeans', 5, 18],
        ['VES-003', 'Vestido Midi Estructurado', 'S', 'Negro', 62.0, 27.0, 'Vestidos', 4, 8],
        ['CHA-004', 'Blazer Ejecutivo', 'M', 'Grafito', 82.0, 36.0, 'Chaquetas', 3, 6],
      ];
      for (const [code, pname, sz, col, pr, cs, cat, ms, qty] of sampleGarments) {
        const pid = uuidv4();
        await db.execute(
          `INSERT INTO products (id, org_id, code, name, size, color, price, cost, category, min_stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [pid, orgId, code, pname, sz, col, pr, cs, cat, ms]
        );
        await db.execute(
          `INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?, ?)`,
          [uuidv4(), orgId, pid, `wh_${orgId}_main`, qty]
        );
      }
    }
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'No se pudo completar el registro' });
  }

  res.json({
    success: true,
    session: {
      token,
      userId,
      username: cleanUser,
      name: name.trim(),
      role: 'admin',
      orgType,
      orgId,
      orgName: orgName.trim(),
    },
  });
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Ingresa tu usuario y contraseña' });
  }

  const db = getDb();
  const cleanUser = String(username).trim().toLowerCase();
  const user = (
    await db.execute(
      `SELECT u.id, u.username, u.password, u.name, u.role, u.org_id, o.type AS org_type, o.name AS org_name
       FROM users u JOIN organizations o ON u.org_id = o.id
       WHERE lower(u.username) = ?`,
      [cleanUser]
    )
  ).rows[0];

  if (!user || !verifyPassword(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales incorrectas' });
  }

  const token = uuidv4();
  await db.execute(
    `INSERT INTO sessions (token, user_id, org_id, org_type, org_name, role, name) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [token, user.id, user.org_id, user.org_type, user.org_name, user.role || 'admin', user.name]
  );

  res.json({
    success: true,
    session: {
      token,
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role || 'admin',
      orgType: user.org_type,
      orgId: user.org_id,
      orgName: user.org_name,
    },
  });
});

app.post('/api/verify-session', async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(401).json({ valid: false });
  const db = getDb();
  const s = (await db.execute('SELECT * FROM sessions WHERE token = ?', [token])).rows[0];
  if (!s) return res.status(401).json({ valid: false });

  res.json({
    valid: true,
    session: {
      token: s.token,
      userId: s.user_id,
      name: s.name,
      role: s.role || 'admin',
      orgType: s.org_type,
      orgId: s.org_id,
      orgName: s.org_name,
    },
  });
});

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Sesión requerida' });
  }
  const token = authHeader.slice(7);
  const db = getDb();
  const session = (await db.execute('SELECT * FROM sessions WHERE token = ?', [token])).rows[0];
  if (!session) {
    return res.status(401).json({ error: 'Sesión expirada o inválida' });
  }
  req.session = session;
  next();
}

// ─── Unified Organization Bootstrap ─────────────────────────────

app.get('/api/bootstrap', authMiddleware, async (req, res) => {
  const db = getDb();
  const orgId = req.session.org_id;

  const [orgRow, whRows, prodRows, invRows, custRows, supRows, waitRows, saleRows, movRows, txRows, closRows, userRows] =
    await Promise.all([
      db.execute('SELECT * FROM organizations WHERE id = ?', [orgId]),
      db.execute('SELECT * FROM warehouses WHERE org_id = ? ORDER BY is_default DESC, created_at ASC', [orgId]),
      db.execute('SELECT * FROM products WHERE org_id = ? ORDER BY name ASC', [orgId]),
      db.execute('SELECT * FROM inventory WHERE org_id = ?', [orgId]),
      db.execute('SELECT * FROM customers WHERE org_id = ? ORDER BY name ASC', [orgId]),
      db.execute('SELECT * FROM suppliers WHERE org_id = ? ORDER BY company ASC', [orgId]),
      db.execute('SELECT * FROM waitlist WHERE org_id = ? ORDER BY created_at DESC', [orgId]),
      db.execute('SELECT * FROM sales WHERE org_id = ? ORDER BY checkout_time DESC LIMIT 300', [orgId]),
      db.execute('SELECT * FROM movements WHERE org_id = ? ORDER BY date DESC LIMIT 250', [orgId]),
      db.execute('SELECT * FROM transactions WHERE org_id = ? ORDER BY created_at DESC LIMIT 300', [orgId]),
      db.execute('SELECT * FROM closures WHERE org_id = ? ORDER BY created_at DESC LIMIT 100', [orgId]),
      db.execute('SELECT id, username, name, role, phone, created_at FROM users WHERE org_id = ? ORDER BY created_at ASC', [orgId]),
    ]);

  const org = orgRow.rows[0] || {};
  let categories = ['General'];
  try {
    categories = JSON.parse(org.categories || '["General"]');
  } catch {}

  const inventoryMap = {};
  for (const r of invRows.rows) {
    inventoryMap[`${r.product_id}::${r.warehouse_id}`] = Number(r.quantity || 0);
  }

  let warehouses = whRows.rows;
  if (warehouses.length === 0) {
    await db.execute(`INSERT INTO warehouses (id, org_id, name, is_default) VALUES ('wh_main', ?, 'Almacén Principal', 1)`, [orgId]);
    warehouses = [{ id: 'wh_main', org_id: orgId, name: 'Almacén Principal', is_default: 1 }];
  }

  const safeParse = (str) => {
    try {
      return JSON.parse(str || '[]');
    } catch {
      return [];
    }
  };

  res.json({
    org: {
      id: org.id,
      name: org.name,
      type: org.type,
      sector: org.sector || 'boutique',
      location: org.location || '',
      bcvRate: Number(org.bcv_rate || 36.5),
      categories,
    },
    warehouses,
    products: prodRows.rows.map((p) => ({
      ...p,
      price: Number(p.price || 0),
      cost: Number(p.cost || 0),
      minStock: Number(p.min_stock ?? 5),
    })),
    inventory: inventoryMap,
    customers: custRows.rows,
    suppliers: supRows.rows,
    waitlist: waitRows.rows.map((w) => ({
      ...w,
      items: safeParse(w.items),
      totalUSD: Number(w.total_usd || 0),
      totalBs: Number(w.total_bs || 0),
    })),
    sales: saleRows.rows.map((s) => ({
      ...s,
      items: safeParse(s.items),
      subtotalUSD: Number(s.subtotal_usd || s.total_usd || 0),
      discountUSD: Number(s.discount_usd || 0),
      totalUSD: Number(s.total_usd || 0),
      totalBs: Number(s.total_bs || 0),
    })),
    movements: movRows.rows,
    transactions: txRows.rows.map((t) => ({
      ...t,
      amountUSD: Number(t.amount_usd || 0),
      amountBs: Number(t.amount_bs || 0),
    })),
    closures: closRows.rows.map((c) => ({
      ...c,
      totalUSD: Number(c.total_usd || 0),
      totalBs: Number(c.total_bs || 0),
    })),
    users: userRows.rows,
  });
});

app.put('/api/org/settings', authMiddleware, async (req, res) => {
  const { bcvRate, categories, name, location } = req.body;
  const db = getDb();
  const orgId = req.session.org_id;
  const current = (await db.execute('SELECT * FROM organizations WHERE id = ?', [orgId])).rows[0];
  if (!current) return res.status(404).json({ error: 'Organización no encontrada' });

  await db.execute(
    `UPDATE organizations SET bcv_rate = ?, categories = ?, name = ?, location = ? WHERE id = ?`,
    [
      bcvRate !== undefined ? Number(bcvRate) : current.bcv_rate,
      categories ? JSON.stringify(categories) : current.categories,
      name ? String(name).trim() : current.name,
      location !== undefined ? String(location).trim() : current.location,
      orgId,
    ]
  );
  res.json({ success: true });
});

// ─── Users / Team Endpoints ─────────────────────────────────────

app.post('/api/users', authMiddleware, async (req, res) => {
  const { username, password, name, role = 'cashier', phone = '' } = req.body;
  if (!username || !password || !name) {
    return res.status(400).json({ error: 'Nombre, usuario y contraseña requeridos' });
  }
  const db = getDb();
  const cleanUser = String(username).trim().toLowerCase();
  const exists = (await db.execute('SELECT id FROM users WHERE lower(username) = ?', [cleanUser])).rows[0];
  if (exists) return res.status(400).json({ error: 'Ese usuario ya está en uso' });

  const id = uuidv4();
  await db.execute(
    `INSERT INTO users (id, username, password, name, role, org_id, phone) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, cleanUser, hashPassword(password), name.trim(), role === 'admin' ? 'admin' : 'cashier', req.session.org_id, phone.trim()]
  );
  res.json({ success: true, id });
});

app.delete('/api/users/:id', authMiddleware, async (req, res) => {
  if (req.params.id === req.session.user_id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propio usuario activo' });
  }
  const db = getDb();
  await db.execute('DELETE FROM users WHERE id = ? AND org_id = ?', [req.params.id, req.session.org_id]);
  res.json({ success: true });
});

// ─── Warehouses Endpoints ───────────────────────────────────────

app.post('/api/warehouses', authMiddleware, async (req, res) => {
  const { name } = req.body;
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Nombre del almacén requerido' });
  const db = getDb();
  const id = `wh_${uuidv4().slice(0, 8)}`;
  await db.execute('INSERT INTO warehouses (id, org_id, name, is_default) VALUES (?, ?, ?, 0)', [
    id,
    req.session.org_id,
    name.trim(),
  ]);
  res.json({ success: true, id });
});

app.delete('/api/warehouses/:id', authMiddleware, async (req, res) => {
  const db = getDb();
  const wh = (await db.execute('SELECT * FROM warehouses WHERE id = ? AND org_id = ?', [req.params.id, req.session.org_id])).rows[0];
  if (!wh) return res.status(404).json({ error: 'Almacén no encontrado' });
  if (wh.is_default) return res.status(400).json({ error: 'No se puede eliminar el almacén principal' });
  await db.execute('DELETE FROM warehouses WHERE id = ? AND org_id = ?', [req.params.id, req.session.org_id]);
  res.json({ success: true });
});

// ─── Products & Inventory Endpoints ─────────────────────────────

app.post('/api/products', authMiddleware, async (req, res) => {
  const { name, price, cost = 0, code = '', size = '', color = '', category = 'General', minStock = 5, supplierId = '', initialStock = 0, warehouseId = 'wh_main' } = req.body;
  if (!name || Number(price) <= 0) {
    return res.status(400).json({ error: 'Nombre y precio mayor a 0 son requeridos' });
  }
  const db = getDb();
  const id = uuidv4();
  const orgId = req.session.org_id;

  await db.execute(
    `INSERT INTO products (id, org_id, code, name, size, color, price, cost, category, min_stock, supplier_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      orgId,
      String(code).trim().toUpperCase(),
      String(name).trim(),
      String(size).trim(),
      String(color).trim(),
      Number(price),
      Number(cost) || 0,
      category,
      Number(minStock) || 5,
      supplierId || '',
    ]
  );

  const initQty = Number(initialStock) || 0;
  if (initQty > 0) {
    await db.execute(
      `INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?, ?)`,
      [uuidv4(), orgId, id, warehouseId, initQty]
    );
    await db.execute(
      `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date)
       VALUES (?, ?, 'entrada', ?, ?, ?, ?, 'Stock inicial', ?, ?)`,
      [uuidv4(), orgId, id, warehouseId, initQty, Number(cost) || 0, req.session.name, new Date().toISOString()]
    );
  }
  res.json({ success: true, id });
});

app.put('/api/products/:id', authMiddleware, async (req, res) => {
  const { name, price, cost = 0, code = '', size = '', color = '', category = 'General', minStock = 5, supplierId = '' } = req.body;
  const db = getDb();
  await db.execute(
    `UPDATE products SET code=?, name=?, size=?, color=?, price=?, cost=?, category=?, min_stock=?, supplier_id=?
     WHERE id=? AND org_id=?`,
    [
      String(code).trim().toUpperCase(),
      String(name).trim(),
      String(size).trim(),
      String(color).trim(),
      Number(price),
      Number(cost) || 0,
      category,
      Number(minStock) || 5,
      supplierId || '',
      req.params.id,
      req.session.org_id,
    ]
  );
  res.json({ success: true });
});

app.delete('/api/products/:id', authMiddleware, async (req, res) => {
  const db = getDb();
  await db.execute('DELETE FROM inventory WHERE product_id = ? AND org_id = ?', [req.params.id, req.session.org_id]);
  await db.execute('DELETE FROM products WHERE id = ? AND org_id = ?', [req.params.id, req.session.org_id]);
  res.json({ success: true });
});

app.post('/api/inventory/entry', authMiddleware, async (req, res) => {
  const { productId, warehouseId, quantity, cost = 0, registerExpense = false, paymentMethod = 'Transferencia', bcvRate = 36.5 } = req.body;
  const qty = Number(quantity);
  if (!productId || !warehouseId || qty <= 0) {
    return res.status(400).json({ error: 'Producto, almacén y cantidad válida requeridos' });
  }
  const db = getDb();
  const orgId = req.session.org_id;
  const prod = (await db.execute('SELECT * FROM products WHERE id = ? AND org_id = ?', [productId, orgId])).rows[0];
  if (!prod) return res.status(404).json({ error: 'Producto no encontrado' });

  const existing = (
    await db.execute('SELECT * FROM inventory WHERE org_id = ? AND product_id = ? AND warehouse_id = ?', [
      orgId,
      productId,
      warehouseId,
    ])
  ).rows[0];

  if (existing) {
    await db.execute('UPDATE inventory SET quantity = quantity + ? WHERE id = ?', [qty, existing.id]);
  } else {
    await db.execute('INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?, ?)', [
      uuidv4(),
      orgId,
      productId,
      warehouseId,
      qty,
    ]);
  }

  const unitCost = Number(cost) > 0 ? Number(cost) : Number(prod.cost || 0);
  if (Number(cost) > 0) {
    await db.execute('UPDATE products SET cost = ? WHERE id = ?', [unitCost, productId]);
  }

  const nowIso = new Date().toISOString();
  await db.execute(
    `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date)
     VALUES (?, ?, 'entrada', ?, ?, ?, ?, 'Entrada de mercancía', ?, ?)`,
    [uuidv4(), orgId, productId, warehouseId, qty, unitCost, req.session.name, nowIso]
  );

  if (registerExpense && unitCost > 0) {
    const totalCostUsd = Number((qty * unitCost).toFixed(2));
    await db.execute(
      `INSERT INTO transactions (id, org_id, tx_type, category, description, amount_usd, amount_bs, payment_method, reference, vendor, created_at)
       VALUES (?, ?, 'Egreso', 'Compra de Mercancía', ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        orgId,
        `Entrada +${qty} uds — ${prod.name}${prod.size ? ' (' + prod.size + ')' : ''}`,
        totalCostUsd,
        Number((totalCostUsd * Number(bcvRate || 36.5)).toFixed(2)),
        paymentMethod,
        prod.code || 'ALM',
        req.session.name,
        nowIso,
      ]
    );
  }

  res.json({ success: true });
});

// ─── Waitlist / Apartados Endpoints ─────────────────────────────

app.post('/api/waitlist', authMiddleware, async (req, res) => {
  const { customerName, items, totalUSD, totalBs, warehouseId, vendor } = req.body;
  if (!customerName || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cliente y productos requeridos para apartar' });
  }
  const db = getDb();
  const orgId = req.session.org_id;

  // Verify stock first
  for (const it of items) {
    const row = (
      await db.execute('SELECT quantity FROM inventory WHERE org_id = ? AND product_id = ? AND warehouse_id = ?', [
        orgId,
        it.product.id,
        warehouseId,
      ])
    ).rows[0];
    const avail = Number(row?.quantity || 0);
    if (avail < it.quantity) {
      return res.status(400).json({ error: `Stock insuficiente para ${it.product.name} (disponible: ${avail})` });
    }
  }

  const nowIso = new Date().toISOString();
  for (const it of items) {
    await db.execute(
      'UPDATE inventory SET quantity = MAX(0, quantity - ?) WHERE org_id = ? AND product_id = ? AND warehouse_id = ?',
      [it.quantity, orgId, it.product.id, warehouseId]
    );
    await db.execute(
      `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date)
       VALUES (?, ?, 'salida', ?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), orgId, it.product.id, warehouseId, it.quantity, it.product.cost || 0, `Apartado: ${customerName}`, vendor || req.session.name, nowIso]
    );
  }

  const id = uuidv4();
  await db.execute(
    `INSERT INTO waitlist (id, org_id, customer_name, items, total_usd, total_bs, vendor, warehouse_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, orgId, customerName.trim(), JSON.stringify(items), Number(totalUSD), Number(totalBs), vendor || req.session.name, warehouseId, nowIso]
  );

  res.json({ success: true, id });
});

app.put('/api/waitlist/:id', authMiddleware, async (req, res) => {
  const { items, bcvRate = 36.5 } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'El apartado no puede quedar vacío' });
  }
  const db = getDb();
  const orgId = req.session.org_id;
  const order = (await db.execute('SELECT * FROM waitlist WHERE id = ? AND org_id = ?', [req.params.id, orgId])).rows[0];
  if (!order) return res.status(404).json({ error: 'Apartado no encontrado' });

  const oldItems = JSON.parse(order.items || '[]');
  const wh = order.warehouse_id;

  // Return old items temporarily
  for (const oldIt of oldItems) {
    const ex = (await db.execute('SELECT id FROM inventory WHERE org_id=? AND product_id=? AND warehouse_id=?', [orgId, oldIt.product.id, wh])).rows[0];
    if (ex) {
      await db.execute('UPDATE inventory SET quantity = quantity + ? WHERE id = ?', [oldIt.quantity, ex.id]);
    } else {
      await db.execute('INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?, ?)', [uuidv4(), orgId, oldIt.product.id, wh, oldIt.quantity]);
    }
  }

  // Verify and deduct new items
  for (const newIt of items) {
    const row = (await db.execute('SELECT quantity FROM inventory WHERE org_id=? AND product_id=? AND warehouse_id=?', [orgId, newIt.product.id, wh])).rows[0];
    if (Number(row?.quantity || 0) < newIt.quantity) {
      // Rollback to old items
      for (const oldIt of oldItems) {
        await db.execute('UPDATE inventory SET quantity = MAX(0, quantity - ?) WHERE org_id=? AND product_id=? AND warehouse_id=?', [oldIt.quantity, orgId, oldIt.product.id, wh]);
      }
      return res.status(400).json({ error: `Stock insuficiente para ${newIt.product.name}` });
    }
  }

  for (const newIt of items) {
    await db.execute('UPDATE inventory SET quantity = MAX(0, quantity - ?) WHERE org_id=? AND product_id=? AND warehouse_id=?', [newIt.quantity, orgId, newIt.product.id, wh]);
  }

  const totalUSD = Number(items.reduce((s, i) => s + i.product.price * i.quantity, 0).toFixed(2));
  const totalBs = Number((totalUSD * Number(bcvRate)).toFixed(2));
  await db.execute('UPDATE waitlist SET items = ?, total_usd = ?, total_bs = ? WHERE id = ?', [
    JSON.stringify(items),
    totalUSD,
    totalBs,
    order.id,
  ]);
  res.json({ success: true });
});

app.delete('/api/waitlist/:id', authMiddleware, async (req, res) => {
  const db = getDb();
  const orgId = req.session.org_id;
  const order = (await db.execute('SELECT * FROM waitlist WHERE id = ? AND org_id = ?', [req.params.id, orgId])).rows[0];
  if (!order) return res.status(404).json({ error: 'Apartado no encontrado' });

  const items = JSON.parse(order.items || '[]');
  const wh = order.warehouse_id;
  const nowIso = new Date().toISOString();

  for (const it of items) {
    const ex = (await db.execute('SELECT id FROM inventory WHERE org_id=? AND product_id=? AND warehouse_id=?', [orgId, it.product.id, wh])).rows[0];
    if (ex) {
      await db.execute('UPDATE inventory SET quantity = quantity + ? WHERE id = ?', [it.quantity, ex.id]);
    } else {
      await db.execute('INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?, ?)', [uuidv4(), orgId, it.product.id, wh, it.quantity]);
    }
    await db.execute(
      `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date)
       VALUES (?, ?, 'devolucion', ?, ?, ?, 0, 'Cancelación de apartado', ?, ?)`,
      [uuidv4(), orgId, it.product.id, wh, it.quantity, req.session.name, nowIso]
    );
  }

  await db.execute('DELETE FROM waitlist WHERE id = ?', [order.id]);
  res.json({ success: true });
});

// ─── Sales & Closures Endpoints ─────────────────────────────────

app.post('/api/sales', authMiddleware, async (req, res) => {
  const {
    customerId = '',
    customerName = 'Cliente Mostrador',
    items,
    subtotalUSD,
    discountUSD = 0,
    totalUSD,
    totalBs,
    paymentMethod = 'Efectivo $',
    warehouseId = 'wh_main',
    vendor,
    isDirect = true,
    waitlistId = null,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'La orden no contiene artículos' });
  }

  const db = getDb();
  const orgId = req.session.org_id;
  const nowIso = new Date().toISOString();

  if (isDirect && !waitlistId) {
    for (const it of items) {
      const row = (await db.execute('SELECT quantity FROM inventory WHERE org_id=? AND product_id=? AND warehouse_id=?', [orgId, it.product.id, warehouseId])).rows[0];
      const avail = Number(row?.quantity || 0);
      if (avail < it.quantity) {
        return res.status(400).json({ error: `Stock insuficiente de "${it.product.name}" (disponible: ${avail})` });
      }
    }
    for (const it of items) {
      await db.execute('UPDATE inventory SET quantity = MAX(0, quantity - ?) WHERE org_id=? AND product_id=? AND warehouse_id=?', [it.quantity, orgId, it.product.id, warehouseId]);
      await db.execute(
        `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date)
         VALUES (?, ?, 'salida', ?, ?, ?, ?, 'Venta POS', ?, ?)`,
        [uuidv4(), orgId, it.product.id, warehouseId, it.quantity, it.product.cost || 0, vendor || req.session.name, nowIso]
      );
    }
  } else if (waitlistId) {
    await db.execute('DELETE FROM waitlist WHERE id = ? AND org_id = ?', [waitlistId, orgId]);
  }

  const countRow = (await db.execute('SELECT COUNT(*) AS c FROM sales WHERE org_id = ?', [orgId])).rows[0];
  const invoiceNo = `FAC-${String(Number(countRow?.c || 0) + 1).padStart(4, '0')}`;
  const saleId = uuidv4();

  await db.execute(
    `INSERT INTO sales (id, org_id, invoice_no, customer_id, customer_name, items, subtotal_usd, discount_usd, total_usd, total_bs, payment_method, vendor, warehouse_id, status, is_direct, checkout_time)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pagada', ?, ?)`,
    [
      saleId,
      orgId,
      invoiceNo,
      customerId || '',
      customerName || 'Cliente Mostrador',
      JSON.stringify(items),
      Number(subtotalUSD ?? totalUSD),
      Number(discountUSD || 0),
      Number(totalUSD),
      Number(totalBs),
      paymentMethod,
      vendor || req.session.name,
      warehouseId,
      isDirect ? 1 : 0,
      nowIso,
    ]
  );

  await db.execute(
    `INSERT INTO transactions (id, org_id, tx_type, category, description, amount_usd, amount_bs, payment_method, reference, vendor, created_at)
     VALUES (?, ?, 'Ingreso', 'Venta POS', ?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      orgId,
      `Factura ${invoiceNo} — ${customerName || 'Cliente Mostrador'}`,
      Number(totalUSD),
      Number(totalBs),
      paymentMethod,
      invoiceNo,
      vendor || req.session.name,
      nowIso,
    ]
  );

  res.json({ success: true, id: saleId, invoiceNo, checkoutTime: nowIso });
});

app.post('/api/sales/:id/cancel', authMiddleware, async (req, res) => {
  const db = getDb();
  const orgId = req.session.org_id;
  const sale = (await db.execute('SELECT * FROM sales WHERE id = ? AND org_id = ?', [req.params.id, orgId])).rows[0];
  if (!sale) return res.status(404).json({ error: 'Factura no encontrada' });
  if (sale.status === 'Anulada') return res.status(400).json({ error: 'Esta factura ya está anulada' });

  const items = JSON.parse(sale.items || '[]');
  const wh = sale.warehouse_id || 'wh_main';
  const nowIso = new Date().toISOString();

  for (const it of items) {
    const pid = it.product?.id;
    if (!pid) continue;
    const ex = (await db.execute('SELECT id FROM inventory WHERE org_id=? AND product_id=? AND warehouse_id=?', [orgId, pid, wh])).rows[0];
    if (ex) {
      await db.execute('UPDATE inventory SET quantity = quantity + ? WHERE id = ?', [it.quantity, ex.id]);
    } else {
      await db.execute('INSERT INTO inventory (id, org_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?, ?)', [uuidv4(), orgId, pid, wh, it.quantity]);
    }
    await db.execute(
      `INSERT INTO movements (id, org_id, type, product_id, warehouse_id, qty, cost, reference, vendor, date)
       VALUES (?, ?, 'devolucion', ?, ?, ?, 0, ?, ?, ?)`,
      [uuidv4(), orgId, pid, wh, it.quantity, `Anulación ${sale.invoice_no}`, req.session.name, nowIso]
    );
  }

  await db.execute(`UPDATE sales SET status = 'Anulada' WHERE id = ?`, [sale.id]);
  await db.execute(
    `INSERT INTO transactions (id, org_id, tx_type, category, description, amount_usd, amount_bs, payment_method, reference, vendor, created_at)
     VALUES (?, ?, 'Egreso', 'Anulación / Devolución', ?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      orgId,
      `Reverso por anulación de ${sale.invoice_no}`,
      Number(sale.total_usd),
      Number(sale.total_bs),
      sale.payment_method,
      sale.invoice_no,
      req.session.name,
      nowIso,
    ]
  );

  res.json({ success: true });
});

app.post('/api/closures', authMiddleware, async (req, res) => {
  const { closureType, vendor, totalUSD, totalBs, salesCount } = req.body;
  const db = getDb();
  const id = uuidv4();
  await db.execute(
    `INSERT INTO closures (id, org_id, closure_type, vendor, total_usd, total_bs, sales_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, req.session.org_id, closureType, vendor || req.session.name, Number(totalUSD || 0), Number(totalBs || 0), Number(salesCount || 0), new Date().toISOString()]
  );
  res.json({ success: true, id });
});

// ─── Customers, Suppliers & Cash Ledger ─────────────────────────

app.post('/api/customers', authMiddleware, async (req, res) => {
  const { docId = '', name, phone = '', email = '', tier = 'Regular' } = req.body;
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Nombre del cliente requerido' });
  const db = getDb();
  const id = uuidv4();
  await db.execute(
    `INSERT INTO customers (id, org_id, doc_id, name, phone, email, tier) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, req.session.org_id, docId.trim(), name.trim(), phone.trim(), email.trim(), tier]
  );
  res.json({ success: true, id });
});

app.delete('/api/customers/:id', authMiddleware, async (req, res) => {
  const db = getDb();
  await db.execute('DELETE FROM customers WHERE id = ? AND org_id = ?', [req.params.id, req.session.org_id]);
  res.json({ success: true });
});

app.post('/api/suppliers', authMiddleware, async (req, res) => {
  const { company, contactName = '', phone = '', email = '', category = 'Textil', leadDays = 5 } = req.body;
  if (!company || !String(company).trim()) return res.status(400).json({ error: 'Empresa o marca requerida' });
  const db = getDb();
  const id = uuidv4();
  await db.execute(
    `INSERT INTO suppliers (id, org_id, company, contact_name, phone, email, category, lead_days) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, req.session.org_id, company.trim(), contactName.trim(), phone.trim(), email.trim(), category.trim(), Number(leadDays) || 5]
  );
  res.json({ success: true, id });
});

app.delete('/api/suppliers/:id', authMiddleware, async (req, res) => {
  const db = getDb();
  await db.execute('DELETE FROM suppliers WHERE id = ? AND org_id = ?', [req.params.id, req.session.org_id]);
  res.json({ success: true });
});

app.post('/api/transactions', authMiddleware, async (req, res) => {
  const { txType, category, description, amountUSD, bcvRate = 36.5, paymentMethod = 'Efectivo $', reference = '' } = req.body;
  if (!description || Number(amountUSD) <= 0) {
    return res.status(400).json({ error: 'Descripción y monto mayor a 0 son requeridos' });
  }
  const db = getDb();
  const id = uuidv4();
  const usd = Number(amountUSD);
  const bs = Number((usd * Number(bcvRate || 36.5)).toFixed(2));
  await db.execute(
    `INSERT INTO transactions (id, org_id, tx_type, category, description, amount_usd, amount_bs, payment_method, reference, vendor, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, req.session.org_id, txType === 'Ingreso' ? 'Ingreso' : 'Egreso', category, description.trim(), usd, bs, paymentMethod, reference.trim(), req.session.name, new Date().toISOString()]
  );
  res.json({ success: true, id });
});

// ─── SPA Catch-All ──────────────────────────────────────────────

app.get('/{*path}', (_req, res) => {
  res.sendFile(join(distPath, 'index.html'));
});

export default app;

const PORT = process.env.PORT || 3001;
if (!process.env.VERCEL) {
  ensureSchema()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`VERSAL | MANAGER server running on port ${PORT}`);
      });
    })
    .catch((e) => console.error('Schema startup error:', e));
}
