import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Clock,
  Package,
  History as HistoryIcon,
  Users,
  Wallet,
  Plus,
  Minus,
  Trash2,
  Search,
  Sun,
  Moon,
  LogOut,
  Menu,
  Warehouse,
  Edit2,
  Printer,
  AlertTriangle,
  CheckCircle2,
  X,
  Truck,
  ShieldCheck,
} from 'lucide-react';
import { getSession, clearSession, loginUser, registerUser } from './core/auth';
import { getStorage, setStorage, orgKey } from './core/storage';
import LoginPage from './components/LoginPage';

const PAYMENT_METHODS = ['Efectivo $', 'Pago Móvil Bs.', 'Punto de Venta', 'Zelle / Transferencia'];

export default function App() {
  const [session, setSessionState] = useState(() => getSession());
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => getStorage('versal_dark_mode', false));
  const [toastMsg, setToastMsg] = useState('');

  // Organization & Operational State (Synced with DB)
  const [bcvRate, setBcvRate] = useState(36.5);
  const [categories, setCategories] = useState(['Camisas y Blusas', 'Pantalones y Jeans', 'Vestidos', 'Chaquetas', 'Calzado', 'Accesorios']);
  const [warehouses, setWarehouses] = useState([{ id: 'wh_main', name: 'Almacén Principal', is_default: 1 }]);
  const [selectedWh, setSelectedWh] = useState('wh_main');
  const [vendor, setVendor] = useState('');

  const [products, setProducts] = useState([]);
  const [inventory, setInventory] = useState({});
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [sales, setSales] = useState([]);
  const [movements, setMovements] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [closures, setClosures] = useState([]);
  const [teamUsers, setTeamUsers] = useState([]);

  // POS State
  const [cart, setCart] = useState([]);
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('Todas');
  const [posSize, setPosSize] = useState('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customCustomerName, setCustomCustomerName] = useState('');
  const [posDiscount, setPosDiscount] = useState('');
  const [posPaymentMethod, setPosPaymentMethod] = useState('Efectivo $');
  const [posCashReceived, setPosCashReceived] = useState('');

  // Sub-tabs & Modals
  const [invTab, setInvTab] = useState('catalog');
  const [dirTab, setDirTab] = useState('customers');
  const [adminTab, setAdminTab] = useState('finance');

  const [productModal, setProductModal] = useState(null); // null | product obj
  const [entryModal, setEntryModal] = useState(null); // null | product obj
  const [entryForm, setEntryForm] = useState({ qty: '', pkgCost: '', unitsPerPkg: '', unitCost: '', registerExpense: true });
  const [editingWaitOrder, setEditingWaitOrder] = useState(null);
  const [editWaitItems, setEditWaitItems] = useState([]);
  const [receiptSale, setReceiptSale] = useState(null);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);

  const [newWhName, setNewWhName] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [movFilterProd, setMovFilterProd] = useState('');
  const [invSearch, setInvSearch] = useState('');
  const [salesSearch, setSalesSearch] = useState('');

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    setStorage('versal_dark_mode', isDarkMode);
    if (isDarkMode) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
  }, [isDarkMode]);

  const apiFetch = useCallback(
    async (path, options = {}) => {
      const activeSession = session || getSession();
      const headers = { 'Content-Type': 'application/json' };
      if (activeSession?.token) headers['Authorization'] = `Bearer ${activeSession.token}`;
      const res = await fetch(`/api${path}`, {
        ...options,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
      }
      return data;
    },
    [session]
  );

  const loadOrganizationData = useCallback(
    async (currentSess) => {
      const target = currentSess || session;
      if (!target?.token) {
        setLoading(false);
        return;
      }
      try {
        const data = await fetch('/api/bootstrap', {
          headers: { Authorization: `Bearer ${target.token}` },
        }).then(async (r) => {
          if (r.status === 401) {
            clearSession();
            setSessionState(null);
            throw new Error('Sesión expirada');
          }
          return r.json();
        });

        setBcvRate(data.org?.bcvRate || 36.5);
        if (Array.isArray(data.org?.categories) && data.org.categories.length > 0) {
          setCategories(data.org.categories);
        }
        const whs = data.warehouses || [];
        setWarehouses(whs);
        if (whs.length > 0 && !whs.some((w) => w.id === selectedWh)) {
          setSelectedWh(whs[0].id);
        }
        setProducts(data.products || []);
        setInventory(data.inventory || {});
        setCustomers(data.customers || []);
        setSuppliers(data.suppliers || []);
        setWaitlist(data.waitlist || []);
        setSales(data.sales || []);
        setMovements(data.movements || []);
        setTransactions(data.transactions || []);
        setClosures(data.closures || []);
        setTeamUsers(data.users || []);
        setVendor((prev) => prev || target.name);
      } catch (err) {
        if (err.message !== 'Sesión expirada') {
          showToast('Modo local temporal activo');
        }
      } finally {
        setLoading(false);
      }
    },
    [session, selectedWh, showToast]
  );

  useEffect(() => {
    loadOrganizationData(session);
  }, [session]);

  const handleLogin = async (username, password) => {
    const res = await loginUser(username, password);
    if (res.success) {
      setSessionState(res.session);
      setVendor(res.session.name);
      setCurrentView('dashboard');
      await loadOrganizationData(res.session);
    }
    return res;
  };

  const handleRegister = async (payload) => {
    const res = await registerUser(payload);
    if (res.success) {
      setSessionState(res.session);
      setVendor(res.session.name);
      setCurrentView('dashboard');
      await loadOrganizationData(res.session);
    }
    return res;
  };

  const handleLogout = () => {
    clearSession();
    setSessionState(null);
    setCart([]);
    setCurrentView('dashboard');
  };

  const getStock = useCallback(
    (productId, whId = selectedWh) => Number(inventory[`${productId}::${whId}`] ?? 0),
    [inventory, selectedWh]
  );

  const moneyUSD = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const moneyBs = (n) => `Bs. ${Number(n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('es-ES') : '—');
  const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '');

  // Persist BCV rate update
  const updateBcvRate = async (val) => {
    const num = Number(val);
    setBcvRate(num);
    if (session && num > 0) {
      const k = orgKey(session.orgType, session.orgId, 'bcv');
      setStorage(k, num);
      try {
        await apiFetch('/org/settings', { method: 'PUT', body: { bcvRate: num } });
      } catch {}
    }
  };

  // Dashboard Computed Metrics
  const dashboardStats = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('es-ES');
    const activeSales = sales.filter((s) => s.status !== 'Anulada');
    const todaySales = activeSales.filter((s) => fmtDate(s.checkout_time) === todayStr);

    const salesTodayUSD = todaySales.reduce((acc, s) => acc + Number(s.totalUSD || 0), 0);
    const totalIncomeUSD = transactions.filter((t) => t.tx_type === 'Ingreso').reduce((a, t) => a + Number(t.amountUSD || 0), 0);
    const totalExpenseUSD = transactions.filter((t) => t.tx_type === 'Egreso').reduce((a, t) => a + Number(t.amountUSD || 0), 0);

    let unitsInWh = 0;
    let retailValueUSD = 0;
    const lowStockList = [];

    products.forEach((p) => {
      const st = getStock(p.id, selectedWh);
      unitsInWh += st;
      retailValueUSD += st * Number(p.price || 0);
      if (st <= Number(p.minStock || 5)) {
        lowStockList.push({ ...p, stock: st });
      }
    });
    lowStockList.sort((a, b) => a.stock - b.stock);

    const byCatMap = {};
    categories.forEach((c) => {
      byCatMap[c] = 0;
    });
    activeSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const prod = products.find((p) => p.id === it.product?.id);
        const cName = prod?.category || it.product?.category || categories[0] || 'General';
        byCatMap[cName] = (byCatMap[cName] || 0) + Number(it.product?.price || 0) * Number(it.quantity || 0);
      });
    });

    const categorySeries = Object.entries(byCatMap)
      .map(([category, revenue]) => ({ category, revenue }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      salesTodayUSD,
      ordersToday: todaySales.length,
      cashBalanceUSD: totalIncomeUSD - totalExpenseUSD,
      totalIncomeUSD,
      totalExpenseUSD,
      unitsInWh,
      retailValueUSD,
      lowStockList,
      categorySeries,
    };
  }, [sales, transactions, products, categories, selectedWh, getStock]);

  // POS Computed & Handlers
  const availableSizes = useMemo(() => {
    const s = new Set();
    products.forEach((p) => {
      if (p.size) s.add(p.size.toUpperCase());
    });
    return Array.from(s);
  }, [products]);

  const filteredPosProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (posCategory !== 'Todas' && p.category !== posCategory) return false;
      if (posSize !== 'ALL' && (p.size || '').toUpperCase() !== posSize) return false;
      if (
        q &&
        !(
          p.name.toLowerCase().includes(q) ||
          (p.code || '').toLowerCase().includes(q) ||
          (p.color || '').toLowerCase().includes(q) ||
          (p.size || '').toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [products, posCategory, posSize, posSearch]);

  const addToCart = (product) => {
    const avail = getStock(product.id, selectedWh);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      const nextQty = (existing ? existing.quantity : 0) + 1;
      if (avail <= 0 || nextQty > avail) {
        showToast(`Stock insuficiente para "${product.name}" (disp: ${avail})`);
        return prev;
      }
      if (existing) {
        return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const changeCartQty = (productId, delta) => {
    const avail = getStock(productId, selectedWh);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.product.id !== productId) return i;
          const nq = i.quantity + delta;
          if (delta > 0 && nq > avail) {
            showToast(`Máximo disponible en este almacén: ${avail}`);
            return i;
          }
          return { ...i, quantity: nq };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const cartSubtotalUSD = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const cartDiscountUSD = Math.min(cartSubtotalUSD, Math.max(0, Number(posDiscount) || 0));
  const cartTotalUSD = Math.max(0, cartSubtotalUSD - cartDiscountUSD);
  const cartTotalBs = cartTotalUSD * bcvRate;

  const resolveCustomerName = () => {
    if (selectedCustomerId) {
      const found = customers.find((c) => c.id === selectedCustomerId);
      if (found) return found.name;
    }
    return customCustomerName.trim() || 'Cliente Mostrador';
  };

  const handleDirectSale = async () => {
    if (cart.length === 0) return;
    try {
      const cname = resolveCustomerName();
      const res = await apiFetch('/sales', {
        method: 'POST',
        body: {
          customerId: selectedCustomerId,
          customerName: cname,
          items: cart,
          subtotalUSD: cartSubtotalUSD,
          discountUSD: cartDiscountUSD,
          totalUSD: cartTotalUSD,
          totalBs: cartTotalBs,
          paymentMethod: posPaymentMethod,
          warehouseId: selectedWh,
          vendor,
          isDirect: true,
        },
      });
      const emitted = {
        invoice_no: res.invoiceNo,
        customer_name: cname,
        items: cart,
        subtotalUSD: cartSubtotalUSD,
        discountUSD: cartDiscountUSD,
        totalUSD: cartTotalUSD,
        totalBs: cartTotalBs,
        payment_method: posPaymentMethod,
        vendor,
        checkout_time: res.checkoutTime,
      };
      setCart([]);
      setPosDiscount('');
      setPosCashReceived('');
      setCustomCustomerName('');
      await loadOrganizationData();
      showToast(`Venta ${res.invoiceNo} registrada`);
      setReceiptSale(emitted);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSaveWaitlist = async () => {
    if (cart.length === 0) return;
    const cname = resolveCustomerName();
    if (cname === 'Cliente Mostrador') {
      showToast('Selecciona un cliente o escribe una referencia para apartar');
      return;
    }
    try {
      await apiFetch('/waitlist', {
        method: 'POST',
        body: {
          customerName: cname,
          items: cart,
          totalUSD: cartTotalUSD,
          totalBs: cartTotalBs,
          warehouseId: selectedWh,
          vendor,
        },
      });
      setCart([]);
      setCustomCustomerName('');
      await loadOrganizationData();
      showToast(`Apartado guardado para ${cname} (stock reservado)`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const settleWaitlistOrder = async (order) => {
    try {
      const totalBsNow = Number((order.totalUSD * bcvRate).toFixed(2));
      const res = await apiFetch('/sales', {
        method: 'POST',
        body: {
          customerName: order.customer_name,
          items: order.items,
          subtotalUSD: order.totalUSD,
          discountUSD: 0,
          totalUSD: order.totalUSD,
          totalBs: totalBsNow,
          paymentMethod: 'Efectivo $',
          warehouseId: order.warehouse_id,
          vendor,
          isDirect: false,
          waitlistId: order.id,
        },
      });
      await loadOrganizationData();
      showToast(`Apartado cobrado (${res.invoiceNo})`);
      setReceiptSale({
        invoice_no: res.invoiceNo,
        customer_name: order.customer_name,
        items: order.items,
        subtotalUSD: order.totalUSD,
        discountUSD: 0,
        totalUSD: order.totalUSD,
        totalBs: totalBsNow,
        payment_method: 'Efectivo $',
        vendor,
        checkout_time: res.checkoutTime,
      });
    } catch (err) {
      showToast(err.message);
    }
  };

  const cancelWaitlistOrder = async (orderId) => {
    try {
      await apiFetch(`/waitlist/${orderId}`, { method: 'DELETE' });
      await loadOrganizationData();
      showToast('Apartado cancelado y prendas devueltas al stock');
    } catch (err) {
      showToast(err.message);
    }
  };

  const saveEditedWaitlist = async () => {
    if (!editingWaitOrder) return;
    try {
      await apiFetch(`/waitlist/${editingWaitOrder.id}`, {
        method: 'PUT',
        body: { items: editWaitItems, bcvRate },
      });
      setEditingWaitOrder(null);
      setEditWaitItems([]);
      await loadOrganizationData();
      showToast('Apartado actualizado');
    } catch (err) {
      showToast(err.message);
    }
  };

  // Closures
  const handleClosure = async (type) => {
    const todayStr = new Date().toLocaleDateString('es-ES');
    const todaySales = sales.filter((s) => s.status !== 'Anulada' && fmtDate(s.checkout_time) === todayStr);
    if (todaySales.length === 0) {
      showToast('No hay ventas activas hoy para generar cierre');
      return;
    }
    if (type === 'definitive') {
      const hasDef = closures.some((c) => c.closure_type === 'definitive' && fmtDate(c.created_at) === todayStr);
      if (hasDef) {
        showToast('Ya se realizó el cierre definitivo del día de hoy');
        return;
      }
    }
    const usd = todaySales.reduce((a, s) => a + s.totalUSD, 0);
    const bs = todaySales.reduce((a, s) => a + s.totalBs, 0);
    try {
      await apiFetch('/closures', {
        method: 'POST',
        body: { closureType: type, vendor, totalUSD: usd, totalBs: bs, salesCount: todaySales.length },
      });
      await loadOrganizationData();
      showToast(type === 'definitive' ? 'Cierre Definitivo registrado' : 'Cierre Parcial registrado');
    } catch (err) {
      showToast(err.message);
    }
  };

  if (!session) {
    return <LoginPage onLogin={handleLogin} onRegister={handleRegister} />;
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--surface-canvas)' }}>
        <div style={{ textAlign: 'center' }}>
          <img
            src={isDarkMode ? '/brand/VERSAL_Manager_Oscuro.png' : '/brand/VERSAL_Manager_Claro.png'}
            alt="VERSAL | MANAGER"
            style={{ height: '28px', margin: '0 auto 14px' }}
          />
          <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>Sincronizando datos de {session.orgName}…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="vm-shell">
      {/* Cabecera Oficial Unificada 64px */}
      <header className="vm-topbar">
        <div className="vm-topbar-left">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title="Alternar menú lateral"
          >
            <Menu size={18} />
          </button>

          <img
            src={isDarkMode ? '/brand/VERSAL_Manager_Oscuro.png' : '/brand/VERSAL_Manager_Claro.png'}
            alt="VERSAL | MANAGER"
            className="vm-logo-lockup"
          />
          <img
            src={isDarkMode ? '/brand/VERSAL_Isotipo_Oscuro.png' : '/brand/VERSAL_Isotipo_Claro.png'}
            alt="VERSAL"
            className="vm-logo-isotipo"
          />

          <span className="vm-org-pill">{session.orgName}</span>
        </div>

        <div className="vm-topbar-right">
          <div className="vm-inline-field" title="Tasa de cambio BCV ($ -> Bs.)">
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>BCV</span>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={bcvRate}
              onChange={(e) => updateBcvRate(e.target.value)}
            />
          </div>

          <div className="vm-inline-field" title="Almacén activo">
            <Warehouse size={14} style={{ color: 'var(--text-muted)' }} />
            <select value={selectedWh} onChange={(e) => setSelectedWh(e.target.value)}>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="vm-inline-field" title="Responsable / Turno en caja" style={{ display: teamUsers.length ? 'inline-flex' : 'none' }}>
            <Users size={14} style={{ color: 'var(--text-muted)' }} />
            <select value={vendor} onChange={(e) => setVendor(e.target.value)}>
              {teamUsers.map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setIsDarkMode(!isDarkMode)}
            title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
            <LogOut size={14} /> Salir
          </button>
        </div>
      </header>

      <div className="vm-body">
        {/* Navegación Lateral Sobria */}
        <aside className={`vm-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div>
            <div className="vm-nav-group">
              <div className="overline" style={{ padding: '0 12px 6px' }}>
                OPERACIÓN
              </div>
              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'dashboard' ? 'active' : ''}`}
                onClick={() => setCurrentView('dashboard')}
              >
                <span className="vm-nav-btn-left">
                  <LayoutDashboard size={17} />
                  <span className="nav-label">Resumen</span>
                </span>
              </button>

              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'pos' ? 'active' : ''}`}
                onClick={() => setCurrentView('pos')}
              >
                <span className="vm-nav-btn-left">
                  <ShoppingBag size={17} />
                  <span className="nav-label">Punto de Venta</span>
                </span>
                {cart.length > 0 && <span className="nav-count">{cart.reduce((a, b) => a + b.quantity, 0)}</span>}
              </button>

              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'waitlist' ? 'active' : ''}`}
                onClick={() => setCurrentView('waitlist')}
              >
                <span className="vm-nav-btn-left">
                  <Clock size={17} />
                  <span className="nav-label">Apartados</span>
                </span>
                {waitlist.length > 0 && <span className="nav-count warn">{waitlist.length}</span>}
              </button>

              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'inventory' ? 'active' : ''}`}
                onClick={() => setCurrentView('inventory')}
              >
                <span className="vm-nav-btn-left">
                  <Package size={17} />
                  <span className="nav-label">Almacén y Prendas</span>
                </span>
                {dashboardStats.lowStockList.length > 0 && (
                  <span className="nav-count warn">{dashboardStats.lowStockList.length}</span>
                )}
              </button>
            </div>

            <div className="vm-nav-group">
              <div className="overline" style={{ padding: '0 12px 6px' }}>
                GESTIÓN Y CONTROL
              </div>
              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'history' ? 'active' : ''}`}
                onClick={() => setCurrentView('history')}
              >
                <span className="vm-nav-btn-left">
                  <HistoryIcon size={17} />
                  <span className="nav-label">Facturación y Cierres</span>
                </span>
              </button>

              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'directory' ? 'active' : ''}`}
                onClick={() => setCurrentView('directory')}
              >
                <span className="vm-nav-btn-left">
                  <Users size={17} />
                  <span className="nav-label">Clientes y Proveedores</span>
                </span>
              </button>

              <button
                type="button"
                className={`vm-nav-btn ${currentView === 'admin' ? 'active' : ''}`}
                onClick={() => setCurrentView('admin')}
              >
                <span className="vm-nav-btn-left">
                  <Wallet size={17} />
                  <span className="nav-label">Finanzas y Equipo</span>
                </span>
              </button>
            </div>
          </div>

          <div className="vm-sidebar-foot-text" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '14px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{vendor}</div>
            <div>Rol: {session.role === 'admin' ? 'Administrador' : 'Cajero'}</div>
          </div>
        </aside>

        {/* Navegación Móvil */}
        <nav className="vm-mobile-nav">
          <button type="button" className={currentView === 'dashboard' ? 'active' : ''} onClick={() => setCurrentView('dashboard')}>
            <LayoutDashboard size={18} />
            <span>Resumen</span>
          </button>
          <button type="button" className={currentView === 'pos' ? 'active' : ''} onClick={() => setCurrentView('pos')}>
            <ShoppingBag size={18} />
            <span>POS</span>
          </button>
          <button type="button" className={currentView === 'waitlist' ? 'active' : ''} onClick={() => setCurrentView('waitlist')}>
            <Clock size={18} />
            <span>Apartados</span>
          </button>
          <button type="button" className={currentView === 'inventory' ? 'active' : ''} onClick={() => setCurrentView('inventory')}>
            <Package size={18} />
            <span>Almacén</span>
          </button>
          <button type="button" className={currentView === 'admin' ? 'active' : ''} onClick={() => setCurrentView('admin')}>
            <Wallet size={18} />
            <span>Caja</span>
          </button>
        </nav>

        {/* Contenido Principal */}
        <main className="vm-main">
          {/* 1. DASHBOARD EJECUTIVO */}
          {currentView === 'dashboard' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Visibilidad Operativa</h1>
                  <p className="vm-page-sub">
                    Indicadores en tiempo real de ventas, flujo de caja y disponibilidad en{' '}
                    {warehouses.find((w) => w.id === selectedWh)?.name || 'Almacén'}
                  </p>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setCurrentView('pos')}>
                  <ShoppingBag size={16} /> Abrir Punto de Venta
                </button>
              </div>

              <div className="kpi-grid">
                <article className="card">
                  <div className="kpi-label">
                    <span>Ventas del Día</span>
                    <span className="badge badge-success">{dashboardStats.ordersToday} facturas</span>
                  </div>
                  <div className="kpi-value">{moneyUSD(dashboardStats.salesTodayUSD)}</div>
                  <div className="kpi-sub">{moneyBs(dashboardStats.salesTodayUSD * bcvRate)}</div>
                </article>

                <article className="card">
                  <div className="kpi-label">
                    <span>Balance Neto en Caja</span>
                    <span className="badge badge-blue">Flujo Real</span>
                  </div>
                  <div className="kpi-value">{moneyUSD(dashboardStats.cashBalanceUSD)}</div>
                  <div className="kpi-sub">
                    Ingresos {moneyUSD(dashboardStats.totalIncomeUSD)} · Gastos {moneyUSD(dashboardStats.totalExpenseUSD)}
                  </div>
                </article>

                <article className="card">
                  <div className="kpi-label">
                    <span>Unidades en Sede</span>
                    <span className="badge badge-neutral">{products.length} referencias</span>
                  </div>
                  <div className="kpi-value">{dashboardStats.unitsInWh} uds</div>
                  <div className="kpi-sub">Valor comercial PVP: {moneyUSD(dashboardStats.retailValueUSD)}</div>
                </article>

                <article className="card">
                  <div className="kpi-label">
                    <span>Alertas de Reposición</span>
                    <span className="badge badge-warn">Stock Mínimo</span>
                  </div>
                  <div className="kpi-value">{dashboardStats.lowStockList.length}</div>
                  <div className="kpi-sub">{waitlist.length} apartados activos por cobrar</div>
                </article>
              </div>

              <div className="split-grid">
                <article className="card">
                  <div className="card-head">
                    <h2 className="card-title">Facturación por Categoría</h2>
                  </div>
                  <div className="bar-list">
                    {dashboardStats.categorySeries.map((c) => {
                      const maxRev = Math.max(1, ...dashboardStats.categorySeries.map((x) => x.revenue));
                      const pct = Math.max(3, (c.revenue / maxRev) * 100);
                      return (
                        <div key={c.category}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                            <span style={{ fontWeight: 500 }}>{c.category}</span>
                            <span className="num" style={{ fontWeight: 600 }}>
                              {moneyUSD(c.revenue)}
                            </span>
                          </div>
                          <div className="bar-track">
                            <div className="bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>

                <article className="card">
                  <div className="card-head">
                    <h2 className="card-title">Prendas y Tallas por Reponer</h2>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setCurrentView('inventory')}>
                      Ir a Almacén
                    </button>
                  </div>
                  {dashboardStats.lowStockList.length === 0 ? (
                    <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
                      Inventario óptimo en todas las tallas y referencias.
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table className="vm-table">
                        <thead>
                          <tr>
                            <th>Referencia</th>
                            <th>Variante</th>
                            <th className="text-right">Disp.</th>
                            <th className="text-right">Acción</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboardStats.lowStockList.slice(0, 5).map((p) => (
                            <tr key={p.id}>
                              <td style={{ fontWeight: 600 }}>{p.name}</td>
                              <td>
                                {p.size ? <span className="badge badge-neutral">T: {p.size}</span> : '—'}{' '}
                                <span style={{ color: 'var(--text-secondary)', fontSize: '12.5px' }}>{p.color}</span>
                              </td>
                              <td className="text-right num">
                                <span className={`badge ${p.stock === 0 ? 'badge-error' : 'badge-warn'}`}>
                                  {p.stock} / {p.minStock}
                                </span>
                              </td>
                              <td className="text-right">
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => {
                                    setEntryModal(p);
                                    setEntryForm({ qty: '12', pkgCost: '', unitsPerPkg: '', unitCost: String(p.cost || ''), registerExpense: true });
                                  }}
                                >
                                  + Surtir
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              </div>

              <article className="card">
                <div className="card-head">
                  <h2 className="card-title">Últimas Operaciones Facturadas</h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setCurrentView('history')}>
                    Ver Historial
                  </button>
                </div>
                <div className="table-wrap">
                  <table className="vm-table">
                    <thead>
                      <tr>
                        <th>Factura</th>
                        <th>Fecha y Hora</th>
                        <th>Cliente</th>
                        <th>Método</th>
                        <th>Estado</th>
                        <th className="text-right">Total $</th>
                        <th className="text-right">Ref. Bs.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sales.slice(0, 6).map((s) => (
                        <tr key={s.id}>
                          <td className="num" style={{ fontWeight: 600 }}>
                            {s.invoice_no || 'VENTA'}
                          </td>
                          <td className="num" style={{ color: 'var(--text-secondary)' }}>
                            {fmtDate(s.checkout_time)} {fmtTime(s.checkout_time)}
                          </td>
                          <td>{s.customer_name}</td>
                          <td>
                            <span className="badge badge-neutral">{s.payment_method}</span>
                          </td>
                          <td>
                            <span className={`badge ${s.status === 'Anulada' ? 'badge-error' : 'badge-success'}`}>
                              {s.status || 'Pagada'}
                            </span>
                          </td>
                          <td className="text-right num" style={{ fontWeight: 600 }}>
                            {moneyUSD(s.totalUSD)}
                          </td>
                          <td className="text-right num" style={{ color: 'var(--text-secondary)' }}>
                            {moneyBs(s.totalBs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </>
          )}

          {/* 2. PUNTO DE VENTA (POS) */}
          {currentView === 'pos' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Punto de Venta</h1>
                  <p className="vm-page-sub">
                    Facturación directa y apartado de mercancía sobre{' '}
                    <strong>{warehouses.find((w) => w.id === selectedWh)?.name}</strong>
                  </p>
                </div>
              </div>

              <div className="pos-grid">
                <div>
                  <div className="card" style={{ padding: '16px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                      <div style={{ position: 'relative', flex: 1, minWidth: '210px' }}>
                        <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                        <input
                          type="search"
                          className="input"
                          style={{ paddingLeft: '36px' }}
                          placeholder="Buscar prenda o producto por nombre, SKU, talla o color…"
                          value={posSearch}
                          onChange={(e) => setPosSearch(e.target.value)}
                        />
                      </div>

                      {availableSizes.length > 0 && (
                        <select className="select" style={{ width: '165px' }} value={posSize} onChange={(e) => setPosSize(e.target.value)}>
                          <option value="ALL">Todas las tallas</option>
                          {availableSizes.map((sz) => (
                            <option key={sz} value={sz}>
                              Talla {sz}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="filter-pills">
                      {['Todas', ...categories].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className={`pill-btn ${posCategory === cat ? 'active' : ''}`}
                          onClick={() => setPosCategory(cat)}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="catalog-grid">
                    {filteredPosProducts.map((p) => {
                      const st = getStock(p.id, selectedWh);
                      const out = st <= 0;
                      const low = st > 0 && st <= Number(p.minStock || 5);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className="product-tile"
                          disabled={out}
                          onClick={() => addToCart(p)}
                        >
                          <div>
                            <div className="tile-code">{p.code || p.category}</div>
                            <div className="tile-title">{p.name}</div>
                            {(p.size || p.color) && (
                              <div className="tile-variants">
                                {p.size && <span className="badge badge-blue">Talla {p.size}</span>}
                                {p.color && <span className="badge badge-neutral">{p.color}</span>}
                              </div>
                            )}
                          </div>

                          <div className="tile-footer">
                            <div>
                              <div className="tile-price">{moneyUSD(p.price)}</div>
                              <div className="num" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                {moneyBs(p.price * bcvRate)}
                              </div>
                            </div>
                            <span className={`badge ${out ? 'badge-error' : low ? 'badge-warn' : 'badge-neutral'}`}>
                              {out ? 'Agotado' : `${st} disp.`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                    {filteredPosProducts.length === 0 && (
                      <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                        No se encontraron artículos con los criterios actuales.
                      </div>
                    )}
                  </div>
                </div>

                {/* Orden / Ticket Activo */}
                <aside className="pos-ticket">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 className="card-title">Orden Actual</h2>
                    {cart.length > 0 && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCart([])}>
                        Vaciar
                      </button>
                    )}
                  </div>

                  <div className="field">
                    <label>Cliente registrado</label>
                    <select
                      className="select"
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                    >
                      <option value="">Cliente Mostrador / Referencia manual</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.tier})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedCustomerId && (
                    <div className="field">
                      <input
                        type="text"
                        className="input"
                        placeholder="Nombre o referencia (requerido para apartar)…"
                        value={customCustomerName}
                        onChange={(e) => setCustomCustomerName(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="cart-scroll">
                    {cart.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--text-muted)', fontSize: '13px' }}>
                        Selecciona prendas o productos del catálogo para agregarlos a la orden.
                      </div>
                    ) : (
                      cart.map((item) => (
                        <div key={item.product.id} className="cart-row">
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: '13px' }}>{item.product.name}</div>
                            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                              {item.product.size ? `T:${item.product.size} · ` : ''}
                              {moneyUSD(item.product.price)} c/u
                            </div>
                          </div>
                          <div className="qty-stepper">
                            <button type="button" onClick={() => changeCartQty(item.product.id, -1)}>
                              <Minus size={13} />
                            </button>
                            <span className="num" style={{ minWidth: '18px', textAlign: 'center', fontWeight: 600 }}>
                              {item.quantity}
                            </span>
                            <button type="button" onClick={() => changeCartQty(item.product.id, 1)}>
                              <Plus size={13} />
                            </button>
                          </div>
                          <div className="num" style={{ fontWeight: 600, minWidth: '64px', textAlign: 'right' }}>
                            {moneyUSD(item.product.price * item.quantity)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label>Descuento ($)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="input num"
                        placeholder="0.00"
                        value={posDiscount}
                        onChange={(e) => setPosDiscount(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Método de pago</label>
                      <select
                        className="select"
                        value={posPaymentMethod}
                        onChange={(e) => setPosPaymentMethod(e.target.value)}
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {posPaymentMethod === 'Efectivo $' && (
                    <div className="field">
                      <label>Efectivo recibido ($) — calcula vuelto</label>
                      <input
                        type="number"
                        min="0"
                        className="input num"
                        placeholder="Ej. 100.00"
                        value={posCashReceived}
                        onChange={(e) => setPosCashReceived(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="ticket-totals">
                    <div className="tot-line">
                      <span>Subtotal</span>
                      <span className="num">{moneyUSD(cartSubtotalUSD)}</span>
                    </div>
                    {cartDiscountUSD > 0 && (
                      <div className="tot-line">
                        <span>Descuento aplicado</span>
                        <span className="num">-{moneyUSD(cartDiscountUSD)}</span>
                      </div>
                    )}
                    <div className="tot-grand">
                      <span>Total USD</span>
                      <span className="num">{moneyUSD(cartTotalUSD)}</span>
                    </div>
                    <div className="tot-bs">Equivalente BCV: {moneyBs(cartTotalBs)}</div>
                    {posPaymentMethod === 'Efectivo $' && Number(posCashReceived) > cartTotalUSD && cartTotalUSD > 0 && (
                      <div className="tot-line" style={{ color: 'var(--status-success)', fontWeight: 600 }}>
                        <span>Vuelto a entregar</span>
                        <span className="num">{moneyUSD(Number(posCashReceived) - cartTotalUSD)}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%', height: '42px' }}
                    disabled={cart.length === 0}
                    onClick={handleDirectSale}
                  >
                    Cobrar y Emitir Factura
                  </button>

                  <button
                    type="button"
                    className="btn btn-executive"
                    style={{ width: '100%' }}
                    disabled={cart.length === 0}
                    onClick={handleSaveWaitlist}
                  >
                    <Clock size={15} /> Guardar en Apartados / Pendientes
                  </button>
                </aside>
              </div>
            </>
          )}

          {/* 3. APARTADOS Y PEDIDOS PENDIENTES */}
          {currentView === 'waitlist' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Apartados y Cuentas Pendientes</h1>
                  <p className="vm-page-sub">
                    Las unidades en esta lista ya están reservadas del inventario para evitar sobreventas
                  </p>
                </div>
              </div>

              {waitlist.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-secondary)' }}>
                  No hay apartados ni pedidos en espera actualmente.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {waitlist.map((order) => (
                    <article
                      key={order.id}
                      className="card"
                      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}
                    >
                      <div>
                        <div className="font-display" style={{ fontSize: '17px', fontWeight: 600 }}>
                          {order.customer_name}
                        </div>
                        <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Registrado: {fmtDate(order.created_at)} {fmtTime(order.created_at)} · Responsable: {order.vendor}
                        </div>
                        <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {(order.items || []).map((it, idx) => (
                            <span key={idx} className="badge badge-neutral">
                              {it.quantity}x {it.product?.name}
                              {it.product?.size ? ` (${it.product.size})` : ''}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                        <div style={{ textAlign: 'right' }}>
                          <div className="font-display num" style={{ fontSize: '20px', fontWeight: 700 }}>
                            {moneyUSD(order.totalUSD)}
                          </div>
                          <div className="num" style={{ fontSize: '12px', color: 'var(--versal-blue-accent-text)' }}>
                            {moneyBs(order.totalUSD * bcvRate)}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingWaitOrder(order);
                              setEditWaitItems([...(order.items || [])]);
                            }}
                          >
                            <Edit2 size={14} /> Editar
                          </button>
                          <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => cancelWaitlistOrder(order.id)}>
                            Devolver Stock
                          </button>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => settleWaitlistOrder(order)}>
                            Cobrar Ahora
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {/* 4. ALMACÉN, PRENDAS Y KÁRDEX */}
          {currentView === 'inventory' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Almacén y Catálogo</h1>
                  <p className="vm-page-sub">
                    Control de referencias, tallas, colores, entradas por bulto y múltiples sedes
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    setProductModal({
                      id: null,
                      code: '',
                      name: '',
                      size: '',
                      color: '',
                      category: categories[0] || 'General',
                      cost: '',
                      price: '',
                      minStock: 5,
                      supplierId: suppliers[0]?.id || '',
                      initialStock: 10,
                    })
                  }
                >
                  <Plus size={16} /> Nueva Prenda / Producto
                </button>
              </div>

              <div className="toolbar">
                <div className="toolbar-group">
                  <button
                    type="button"
                    className={`pill-btn ${invTab === 'catalog' ? 'active' : ''}`}
                    onClick={() => setInvTab('catalog')}
                  >
                    Catálogo y Existencias
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${invTab === 'movements' ? 'active' : ''}`}
                    onClick={() => setInvTab('movements')}
                  >
                    Kárdex de Movimientos
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${invTab === 'warehouses' ? 'active' : ''}`}
                    onClick={() => setInvTab('warehouses')}
                  >
                    Almacenes y Categorías
                  </button>
                </div>

                {invTab === 'catalog' && (
                  <input
                    type="search"
                    className="input"
                    style={{ maxWidth: '270px' }}
                    placeholder="Filtrar SKU, nombre, talla o color…"
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                  />
                )}
              </div>

              {invTab === 'catalog' && (
                <div className="table-wrap">
                  <table className="vm-table">
                    <thead>
                      <tr>
                        <th>Código SKU</th>
                        <th>Prenda / Artículo</th>
                        <th>Categoría</th>
                        <th>Talla / Color</th>
                        <th className="text-right">Costo $</th>
                        <th className="text-right">Precio $</th>
                        <th className="text-right">Margen</th>
                        <th className="text-right">Stock Sede</th>
                        <th className="text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products
                        .filter((p) => {
                          const q = invSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            p.name.toLowerCase().includes(q) ||
                            (p.code || '').toLowerCase().includes(q) ||
                            (p.color || '').toLowerCase().includes(q) ||
                            (p.size || '').toLowerCase().includes(q)
                          );
                        })
                        .map((p) => {
                          const st = getStock(p.id, selectedWh);
                          const margin = p.price > 0 ? (((p.price - p.cost) / p.price) * 100).toFixed(0) : 0;
                          return (
                            <tr key={p.id}>
                              <td className="num" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                                {p.code || '—'}
                              </td>
                              <td style={{ fontWeight: 600 }}>{p.name}</td>
                              <td>{p.category}</td>
                              <td>
                                {p.size ? <span className="badge badge-blue">{p.size}</span> : null}{' '}
                                <span style={{ color: 'var(--text-secondary)' }}>{p.color || '—'}</span>
                              </td>
                              <td className="text-right num">{moneyUSD(p.cost)}</td>
                              <td className="text-right num" style={{ fontWeight: 600 }}>
                                {moneyUSD(p.price)}
                              </td>
                              <td className="text-right num">{margin}%</td>
                              <td className="text-right num">
                                <span className={`badge ${st === 0 ? 'badge-error' : st <= p.minStock ? 'badge-warn' : 'badge-success'}`}>
                                  {st} uds
                                </span>
                              </td>
                              <td className="text-right">
                                <div style={{ display: 'inline-flex', gap: '6px' }}>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() => {
                                      setEntryModal(p);
                                      setEntryForm({ qty: '', pkgCost: '', unitsPerPkg: '', unitCost: String(p.cost || ''), registerExpense: true });
                                    }}
                                  >
                                    + Entrada
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => setProductModal({ ...p, supplierId: p.supplier_id || '' })}
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    style={{ color: 'var(--status-error)' }}
                                    onClick={async () => {
                                      await apiFetch(`/products/${p.id}`, { method: 'DELETE' });
                                      await loadOrganizationData();
                                      showToast('Artículo eliminado');
                                    }}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}

              {invTab === 'movements' && (
                <div className="card">
                  <div className="card-head">
                    <h2 className="card-title">Historial de Entradas, Salidas y Devoluciones</h2>
                    <select
                      className="select"
                      style={{ maxWidth: '260px' }}
                      value={movFilterProd}
                      onChange={(e) => setMovFilterProd(e.target.value)}
                    >
                      <option value="">Todos los artículos</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.size ? `(${p.size})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="table-wrap">
                    <table className="vm-table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Tipo</th>
                          <th>Artículo</th>
                          <th>Almacén</th>
                          <th className="text-right">Cantidad</th>
                          <th className="text-right">Costo Unit.</th>
                          <th>Referencia</th>
                        </tr>
                      </thead>
                      <tbody>
                        {movements
                          .filter((m) => !movFilterProd || m.product_id === movFilterProd)
                          .map((m) => {
                            const prod = products.find((p) => p.id === m.product_id);
                            const wh = warehouses.find((w) => w.id === m.warehouse_id);
                            return (
                              <tr key={m.id}>
                                <td className="num" style={{ color: 'var(--text-secondary)' }}>
                                  {fmtDate(m.date)} {fmtTime(m.date)}
                                </td>
                                <td>
                                  <span
                                    className={`badge ${
                                      m.type === 'entrada' ? 'badge-success' : m.type === 'devolucion' ? 'badge-blue' : 'badge-neutral'
                                    }`}
                                  >
                                    {String(m.type).toUpperCase()}
                                  </span>
                                </td>
                                <td style={{ fontWeight: 600 }}>{prod ? `${prod.name} ${prod.size ? '(' + prod.size + ')' : ''}` : m.product_id}</td>
                                <td>{wh?.name || m.warehouse_id}</td>
                                <td className="text-right num" style={{ fontWeight: 600 }}>
                                  {m.qty}
                                </td>
                                <td className="text-right num">{m.cost > 0 ? moneyUSD(m.cost) : '—'}</td>
                                <td style={{ color: 'var(--text-secondary)' }}>{m.reference}</td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {invTab === 'warehouses' && (
                <div className="split-grid">
                  <article className="card">
                    <div className="card-head">
                      <h2 className="card-title">Sedes y Almacenes</h2>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                      <input
                        type="text"
                        className="input"
                        placeholder="Nombre de nuevo almacén o sucursal…"
                        value={newWhName}
                        onChange={(e) => setNewWhName(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-executive"
                        onClick={async () => {
                          if (!newWhName.trim()) return;
                          await apiFetch('/warehouses', { method: 'POST', body: { name: newWhName.trim() } });
                          setNewWhName('');
                          await loadOrganizationData();
                          showToast('Nuevo almacén habilitado');
                        }}
                      >
                        Agregar
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {warehouses.map((w) => (
                        <div
                          key={w.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '10px 14px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <span style={{ fontWeight: 600 }}>
                            {w.name} {w.is_default ? <span className="badge badge-blue">Principal</span> : null}
                          </span>
                          {!w.is_default && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--status-error)' }}
                              onClick={async () => {
                                await apiFetch(`/warehouses/${w.id}`, { method: 'DELETE' });
                                await loadOrganizationData();
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>

                  <article className="card">
                    <div className="card-head">
                      <h2 className="card-title">Categorías del Negocio</h2>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                      <input
                        type="text"
                        className="input"
                        placeholder="Ej. Colección Invierno, Deportivo…"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-executive"
                        onClick={async () => {
                          const c = newCatName.trim();
                          if (!c || categories.includes(c)) return;
                          const next = [...categories, c];
                          setCategories(next);
                          setNewCatName('');
                          await apiFetch('/org/settings', { method: 'PUT', body: { categories: next } });
                          showToast('Categoría guardada');
                        }}
                      >
                        Agregar
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {categories.map((cat) => (
                        <span key={cat} className="badge badge-neutral" style={{ padding: '6px 10px', fontSize: '12.5px' }}>
                          {cat}
                          {categories.length > 1 && (
                            <button
                              type="button"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: '6px', color: 'var(--status-error)' }}
                              onClick={async () => {
                                const next = categories.filter((x) => x !== cat);
                                setCategories(next);
                                await apiFetch('/org/settings', { method: 'PUT', body: { categories: next } });
                              }}
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </article>
                </div>
              )}
            </>
          )}

          {/* 5. FACTURACIÓN Y CIERRES DE CAJA */}
          {currentView === 'history' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Facturación y Cierres de Turno</h1>
                  <p className="vm-page-sub">Comprobantes emitidos, anulaciones con retorno de stock y cierres diarios</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-outline" onClick={() => handleClosure('partial')}>
                    Registrar Cierre Parcial
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => handleClosure('definitive')}>
                    Cierre Definitivo del Día
                  </button>
                </div>
              </div>

              {closures.length > 0 && (
                <article className="card" style={{ marginBottom: '18px' }}>
                  <div className="card-head" style={{ marginBottom: '10px' }}>
                    <h2 className="card-title">Cierres Registrados</h2>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    {closures.slice(0, 6).map((c) => (
                      <div
                        key={c.id}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          background: 'var(--surface-subtle)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '12.5px',
                        }}
                      >
                        <span className={`badge ${c.closure_type === 'definitive' ? 'badge-blue' : 'badge-neutral'}`}>
                          {c.closure_type === 'definitive' ? 'DEFINITIVO' : 'PARCIAL'}
                        </span>{' '}
                        <strong className="num" style={{ marginLeft: '6px' }}>
                          {moneyUSD(c.totalUSD)}
                        </strong>{' '}
                        <span style={{ color: 'var(--text-secondary)' }}>
                          ({fmtDate(c.created_at)} {fmtTime(c.created_at)} · {c.vendor})
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              <div className="toolbar">
                <input
                  type="search"
                  className="input"
                  style={{ maxWidth: '300px' }}
                  placeholder="Buscar por N° factura, cliente o vendedor…"
                  value={salesSearch}
                  onChange={(e) => setSalesSearch(e.target.value)}
                />
              </div>

              <div className="table-wrap">
                <table className="vm-table">
                  <thead>
                    <tr>
                      <th>Factura</th>
                      <th>Fecha</th>
                      <th>Cliente</th>
                      <th>Detalle</th>
                      <th>Pago</th>
                      <th>Estado</th>
                      <th className="text-right">Total $</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales
                      .filter((s) => {
                        const q = salesSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          (s.invoice_no || '').toLowerCase().includes(q) ||
                          (s.customer_name || '').toLowerCase().includes(q) ||
                          (s.vendor || '').toLowerCase().includes(q)
                        );
                      })
                      .map((s) => (
                        <tr key={s.id}>
                          <td className="num" style={{ fontWeight: 600 }}>
                            {s.invoice_no || 'ORD'}
                          </td>
                          <td className="num" style={{ color: 'var(--text-secondary)' }}>
                            {fmtDate(s.checkout_time)} {fmtTime(s.checkout_time)}
                          </td>
                          <td style={{ fontWeight: 500 }}>{s.customer_name}</td>
                          <td style={{ maxWidth: '240px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {(s.items || []).map((i) => `${i.quantity}x ${i.product?.name}`).join(', ')}
                          </td>
                          <td>
                            <span className="badge badge-neutral">{s.payment_method}</span>
                          </td>
                          <td>
                            <span className={`badge ${s.status === 'Anulada' ? 'badge-error' : 'badge-success'}`}>
                              {s.status || 'Pagada'}
                            </span>
                          </td>
                          <td className="text-right num" style={{ fontWeight: 700 }}>
                            {moneyUSD(s.totalUSD)}
                          </td>
                          <td className="text-right">
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setReceiptSale(s)}>
                                <Printer size={13} /> Ticket
                              </button>
                              {s.status !== 'Anulada' && (
                                <button
                                  type="button"
                                  className="btn btn-danger-soft btn-sm"
                                  onClick={async () => {
                                    await apiFetch(`/sales/${s.id}/cancel`, { method: 'POST' });
                                    await loadOrganizationData();
                                    showToast(`Factura ${s.invoice_no} anulada y stock restaurado`);
                                  }}
                                >
                                  Anular
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* 6. CLIENTES Y PROVEEDORES */}
          {currentView === 'directory' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Directorio Comercial</h1>
                  <p className="vm-page-sub">Cartera de clientes frecuentes y proveedores de mercancía</p>
                </div>
                {dirTab === 'customers' ? (
                  <button type="button" className="btn btn-primary" onClick={() => setCustomerModalOpen(true)}>
                    <Plus size={16} /> Registrar Cliente
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => setSupplierModalOpen(true)}>
                    <Plus size={16} /> Registrar Proveedor
                  </button>
                )}
              </div>

              <div className="toolbar">
                <div className="toolbar-group">
                  <button
                    type="button"
                    className={`pill-btn ${dirTab === 'customers' ? 'active' : ''}`}
                    onClick={() => setDirTab('customers')}
                  >
                    Clientes ({customers.length})
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${dirTab === 'suppliers' ? 'active' : ''}`}
                    onClick={() => setDirTab('suppliers')}
                  >
                    Proveedores y Marcas ({suppliers.length})
                  </button>
                </div>
              </div>

              {dirTab === 'customers' ? (
                <div className="table-wrap">
                  <table className="vm-table">
                    <thead>
                      <tr>
                        <th>Documento</th>
                        <th>Nombre</th>
                        <th>Teléfono</th>
                        <th>Correo</th>
                        <th>Segmento</th>
                        <th className="text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="num">{c.doc_id || '—'}</td>
                          <td style={{ fontWeight: 600 }}>{c.name}</td>
                          <td className="num">{c.phone || '—'}</td>
                          <td>{c.email || '—'}</td>
                          <td>
                            <span className={`badge ${c.tier === 'VIP' ? 'badge-blue' : 'badge-neutral'}`}>{c.tier}</span>
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--status-error)' }}
                              onClick={async () => {
                                await apiFetch(`/customers/${c.id}`, { method: 'DELETE' });
                                await loadOrganizationData();
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="vm-table">
                    <thead>
                      <tr>
                        <th>Empresa / Taller</th>
                        <th>Contacto</th>
                        <th>Teléfono</th>
                        <th>Línea / Categoría</th>
                        <th className="text-right">Entrega Est.</th>
                        <th className="text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suppliers.map((s) => (
                        <tr key={s.id}>
                          <td style={{ fontWeight: 600 }}>
                            <Truck size={14} style={{ display: 'inline', marginRight: '6px', color: 'var(--text-muted)' }} />
                            {s.company}
                          </td>
                          <td>{s.contact_name || '—'}</td>
                          <td className="num">{s.phone || '—'}</td>
                          <td>
                            <span className="badge badge-neutral">{s.category}</span>
                          </td>
                          <td className="text-right num">{s.lead_days} días</td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--status-error)' }}
                              onClick={async () => {
                                await apiFetch(`/suppliers/${s.id}`, { method: 'DELETE' });
                                await loadOrganizationData();
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* 7. FINANZAS, LIBRO DE CAJA Y EQUIPO */}
          {currentView === 'admin' && (
            <>
              <div className="vm-page-header">
                <div>
                  <h1 className="vm-page-title">Finanzas y Equipo</h1>
                  <p className="vm-page-sub">Control de ingresos, gastos operativos y permisos de usuarios del negocio</p>
                </div>
                {adminTab === 'finance' ? (
                  <button type="button" className="btn btn-primary" onClick={() => setTxModalOpen(true)}>
                    <Plus size={16} /> Registrar Ingreso / Gasto
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => setUserModalOpen(true)}>
                    <Plus size={16} /> Agregar Usuario / Cajero
                  </button>
                )}
              </div>

              <div className="toolbar">
                <div className="toolbar-group">
                  <button
                    type="button"
                    className={`pill-btn ${adminTab === 'finance' ? 'active' : ''}`}
                    onClick={() => setAdminTab('finance')}
                  >
                    Libro de Caja y Gastos
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${adminTab === 'users' ? 'active' : ''}`}
                    onClick={() => setAdminTab('users')}
                  >
                    Usuarios de {session.orgName} ({teamUsers.length})
                  </button>
                </div>
              </div>

              {adminTab === 'finance' ? (
                <>
                  <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                    <article className="card">
                      <div className="kpi-label">
                        <span>Total Ingresos</span>
                        <span className="badge badge-success">Entradas</span>
                      </div>
                      <div className="kpi-value">{moneyUSD(dashboardStats.totalIncomeUSD)}</div>
                      <div className="kpi-sub">{moneyBs(dashboardStats.totalIncomeUSD * bcvRate)}</div>
                    </article>

                    <article className="card">
                      <div className="kpi-label">
                        <span>Total Egresos y Gastos</span>
                        <span className="badge badge-error">Salidas</span>
                      </div>
                      <div className="kpi-value">{moneyUSD(dashboardStats.totalExpenseUSD)}</div>
                      <div className="kpi-sub">{moneyBs(dashboardStats.totalExpenseUSD * bcvRate)}</div>
                    </article>

                    <article className="card">
                      <div className="kpi-label">
                        <span>Flujo Neto Disponible</span>
                        <span className="badge badge-blue">Caja Real</span>
                      </div>
                      <div className="kpi-value">{moneyUSD(dashboardStats.cashBalanceUSD)}</div>
                      <div className="kpi-sub">{moneyBs(dashboardStats.cashBalanceUSD * bcvRate)}</div>
                    </article>
                  </div>

                  <div className="table-wrap">
                    <table className="vm-table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Tipo</th>
                          <th>Categoría</th>
                          <th>Concepto</th>
                          <th>Método</th>
                          <th className="text-right">Monto $</th>
                          <th className="text-right">Ref. Bs.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((t) => {
                          const isInc = t.tx_type === 'Ingreso';
                          return (
                            <tr key={t.id}>
                              <td className="num" style={{ color: 'var(--text-secondary)' }}>
                                {fmtDate(t.created_at)} {fmtTime(t.created_at)}
                              </td>
                              <td>
                                <span className={`badge ${isInc ? 'badge-success' : 'badge-error'}`}>{t.tx_type}</span>
                              </td>
                              <td>{t.category}</td>
                              <td style={{ fontWeight: 500 }}>{t.description}</td>
                              <td>
                                <span className="badge badge-neutral">{t.payment_method}</span>
                              </td>
                              <td
                                className="text-right num"
                                style={{ fontWeight: 700, color: isInc ? 'var(--status-success)' : 'var(--status-error)' }}
                              >
                                {isInc ? '+' : '-'}
                                {moneyUSD(t.amountUSD)}
                              </td>
                              <td className="text-right num" style={{ color: 'var(--text-secondary)' }}>
                                {moneyBs(t.amountBs || t.amountUSD * bcvRate)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="table-wrap">
                  <table className="vm-table">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Usuario Acceso</th>
                        <th>Rol</th>
                        <th className="text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamUsers.map((u) => (
                        <tr key={u.id}>
                          <td style={{ fontWeight: 600 }}>
                            <ShieldCheck size={15} style={{ display: 'inline', marginRight: '6px', color: 'var(--versal-blue-accent-text)' }} />
                            {u.name}
                          </td>
                          <td className="num">{u.username}</td>
                          <td>
                            <span className={`badge ${u.role === 'admin' ? 'badge-blue' : 'badge-neutral'}`}>
                              {u.role === 'admin' ? 'Administrador' : 'Cajero / Vendedor'}
                            </span>
                          </td>
                          <td className="text-right">
                            {u.id !== session.userId && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--status-error)' }}
                                onClick={async () => {
                                  await apiFetch(`/users/${u.id}`, { method: 'DELETE' });
                                  await loadOrganizationData();
                                  showToast('Usuario eliminado');
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ─── MODAL: Crear / Editar Prenda o Producto ─────────────── */}
      {productModal && (
        <div className="modal-backdrop">
          <form
            className="modal-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (productModal.id) {
                  await apiFetch(`/products/${productModal.id}`, { method: 'PUT', body: productModal });
                  showToast('Referencia actualizada');
                } else {
                  await apiFetch('/products', {
                    method: 'POST',
                    body: { ...productModal, warehouseId: selectedWh },
                  });
                  showToast('Nueva referencia creada');
                }
                setProductModal(null);
                await loadOrganizationData();
              } catch (err) {
                showToast(err.message);
              }
            }}
          >
            <div className="card-head">
              <h3 className="card-title">{productModal.id ? 'Editar Referencia' : 'Nueva Prenda / Artículo'}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProductModal(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="form-grid">
              <div className="field">
                <label>Código / SKU</label>
                <input
                  type="text"
                  className="input num"
                  placeholder="CAM-OXF-M"
                  value={productModal.code}
                  onChange={(e) => setProductModal({ ...productModal, code: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Categoría</label>
                <select
                  className="select"
                  value={productModal.category}
                  onChange={(e) => setProductModal({ ...productModal, category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field full">
                <label>Nombre del artículo</label>
                <input
                  type="text"
                  className="input"
                  required
                  placeholder="Ej. Camisa Lino Cuello Mao"
                  value={productModal.name}
                  onChange={(e) => setProductModal({ ...productModal, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Talla (opcional)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="XS, S, M, L, 32, Única"
                  value={productModal.size || ''}
                  onChange={(e) => setProductModal({ ...productModal, size: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Color / Variante</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Blanco, Negro, Índigo"
                  value={productModal.color || ''}
                  onChange={(e) => setProductModal({ ...productModal, color: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Costo Unitario ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input num"
                  value={productModal.cost}
                  onChange={(e) => setProductModal({ ...productModal, cost: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio de Venta PVP ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className="input num"
                  value={productModal.price}
                  onChange={(e) => setProductModal({ ...productModal, price: e.target.value })}
                />
              </div>
              {!productModal.id && (
                <div className="field">
                  <label>Existencia Inicial</label>
                  <input
                    type="number"
                    min="0"
                    className="input num"
                    value={productModal.initialStock}
                    onChange={(e) => setProductModal({ ...productModal, initialStock: e.target.value })}
                  />
                </div>
              )}
              <div className="field">
                <label>Stock Mínimo Alerta</label>
                <input
                  type="number"
                  min="1"
                  className="input num"
                  value={productModal.minStock}
                  onChange={(e) => setProductModal({ ...productModal, minStock: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px' }}>
              <button type="button" className="btn btn-outline" onClick={() => setProductModal(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                Guardar Referencia
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: Entrada de Mercancía con Calculadora de Bulto ── */}
      {entryModal && (
        <div className="modal-backdrop">
          <form
            className="modal-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/inventory/entry', {
                  method: 'POST',
                  body: {
                    productId: entryModal.id,
                    warehouseId: selectedWh,
                    quantity: Number(entryForm.qty),
                    cost: Number(entryForm.unitCost) || 0,
                    registerExpense: entryForm.registerExpense,
                    bcvRate,
                  },
                });
                setEntryModal(null);
                await loadOrganizationData();
                showToast('Entrada de mercancía registrada');
              } catch (err) {
                showToast(err.message);
              }
            }}
          >
            <div className="card-head">
              <h3 className="card-title">Entrada a Almacén</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEntryModal(null)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ marginBottom: '14px', padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-subtle)' }}>
              <div style={{ fontWeight: 600 }}>
                {entryModal.name} {entryModal.size ? `(Talla ${entryModal.size})` : ''}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Destino: {warehouses.find((w) => w.id === selectedWh)?.name}
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label>Unidades a ingresar (+)</label>
                <input
                  type="number"
                  min="1"
                  required
                  className="input num"
                  value={entryForm.qty}
                  onChange={(e) => setEntryForm({ ...entryForm, qty: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Costo Unitario ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input num"
                  value={entryForm.unitCost}
                  onChange={(e) => setEntryForm({ ...entryForm, unitCost: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Cálculo opcional: Costo x Bulto ($)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input num"
                  placeholder="Ej. 180.00"
                  value={entryForm.pkgCost}
                  onChange={(e) => {
                    const pk = e.target.value;
                    const u = Number(entryForm.unitsPerPkg) || 0;
                    setEntryForm({
                      ...entryForm,
                      pkgCost: pk,
                      unitCost: u > 0 ? ((Number(pk) || 0) / u).toFixed(2) : entryForm.unitCost,
                    });
                  }}
                />
              </div>
              <div className="field">
                <label>Unidades por Bulto</label>
                <input
                  type="number"
                  min="1"
                  className="input num"
                  placeholder="Ej. 12"
                  value={entryForm.unitsPerPkg}
                  onChange={(e) => {
                    const u = e.target.value;
                    const pk = Number(entryForm.pkgCost) || 0;
                    setEntryForm({
                      ...entryForm,
                      unitsPerPkg: u,
                      unitCost: Number(u) > 0 && pk > 0 ? (pk / Number(u)).toFixed(2) : entryForm.unitCost,
                    });
                  }}
                />
              </div>
              <div className="field full" style={{ marginTop: '4px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={entryForm.registerExpense}
                    onChange={(e) => setEntryForm({ ...entryForm, registerExpense: e.target.checked })}
                  />
                  Registrar costo total de esta compra como Egreso en Finanzas
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="button" className="btn btn-outline" onClick={() => setEntryModal(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                Confirmar Entrada
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: Editar Apartado / Pendiente ──────────────────── */}
      {editingWaitOrder && (
        <div className="modal-backdrop">
          <div className="modal-panel">
            <div className="card-head">
              <h3 className="card-title">Editar Apartado — {editingWaitOrder.customer_name}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingWaitOrder(null)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px', maxHeight: '100px', overflowY: 'auto' }}>
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEditWaitItems((prev) => {
                      const ex = prev.find((x) => x.product.id === p.id);
                      if (ex) return prev.map((x) => (x.product.id === p.id ? { ...x, quantity: x.quantity + 1 } : x));
                      return [...prev, { product: p, quantity: 1 }];
                    });
                  }}
                >
                  + {p.name} {p.size ? `(${p.size})` : ''}
                </button>
              ))}
            </div>

            <div className="cart-scroll">
              {editWaitItems.map((it) => (
                <div key={it.product.id} className="cart-row">
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{it.product.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{moneyUSD(it.product.price)} c/u</div>
                  </div>
                  <div className="qty-stepper">
                    <button
                      type="button"
                      onClick={() =>
                        setEditWaitItems((prev) =>
                          prev
                            .map((x) => (x.product.id === it.product.id ? { ...x, quantity: x.quantity - 1 } : x))
                            .filter((x) => x.quantity > 0)
                        )
                      }
                    >
                      <Minus size={13} />
                    </button>
                    <span className="num" style={{ minWidth: '18px', textAlign: 'center' }}>
                      {it.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditWaitItems((prev) =>
                          prev.map((x) => (x.product.id === it.product.id ? { ...x, quantity: x.quantity + 1 } : x))
                        )
                      }
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="button" className="btn btn-outline" onClick={() => setEditingWaitOrder(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={saveEditedWaitlist}>
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: Comprobante Imprimible (Versión Monocromática B.1) */}
      {receiptSale && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: '410px' }}>
            <div className="card-head no-print">
              <h3 className="card-title">Comprobante Emitido</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReceiptSale(null)}>
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                color: '#0A0A0A',
                padding: '20px',
                borderRadius: '8px',
                border: '1px dashed #CBD2DB',
                fontSize: '12.5px',
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                <img
                  src="/brand/VERSAL_Horizontal_Monocromo_Negro.png"
                  alt="VERSAL"
                  style={{ height: '22px', margin: '0 auto 6px', objectFit: 'contain' }}
                />
                <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{session.orgName}</div>
                <div style={{ color: '#5A5E66', fontSize: '11.5px' }}>
                  {receiptSale.invoice_no} · {fmtDate(receiptSale.checkout_time)} {fmtTime(receiptSale.checkout_time)}
                </div>
              </div>

              <div style={{ borderTop: '1px dashed #CBD2DB', borderBottom: '1px dashed #CBD2DB', padding: '8px 0', marginBottom: '10px' }}>
                <div>Cliente: {receiptSale.customer_name}</div>
                <div>Pago: {receiptSale.payment_method}</div>
                <div>Atendido por: {receiptSale.vendor}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                {(receiptSale.items || []).map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>
                      {it.quantity}x {it.product?.name}
                      {it.product?.size ? ` (${it.product.size})` : ''}
                    </span>
                    <span className="num" style={{ fontWeight: 600 }}>
                      {moneyUSD((it.product?.price || 0) * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: '1px solid #0A0A0A', paddingTop: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px' }}>
                  <span>TOTAL USD</span>
                  <span className="num">{moneyUSD(receiptSale.totalUSD)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5A5E66', marginTop: '2px' }}>
                  <span>Equivalente Bs.</span>
                  <span className="num">{moneyBs(receiptSale.totalBs)}</span>
                </div>
              </div>
            </div>

            <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
              <button type="button" className="btn btn-outline" onClick={() => setReceiptSale(null)}>
                Cerrar
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: Nuevo Cliente ────────────────────────────────── */}
      {customerModalOpen && (
        <div className="modal-backdrop">
          <form
            className="modal-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await apiFetch('/customers', {
                method: 'POST',
                body: {
                  docId: fd.get('docId'),
                  name: fd.get('name'),
                  phone: fd.get('phone'),
                  email: fd.get('email'),
                  tier: fd.get('tier'),
                },
              });
              setCustomerModalOpen(false);
              await loadOrganizationData();
              showToast('Cliente registrado');
            }}
          >
            <div className="card-head">
              <h3 className="card-title">Registrar Cliente</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCustomerModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Cédula / RIF / DNI</label>
                <input name="docId" className="input num" placeholder="V-12345678" />
              </div>
              <div className="field">
                <label>Segmento</label>
                <select name="tier" className="select">
                  <option value="Regular">Regular</option>
                  <option value="Frecuente">Frecuente</option>
                  <option value="VIP">VIP</option>
                </select>
              </div>
              <div className="field full">
                <label>Nombre completo</label>
                <input name="name" required className="input" />
              </div>
              <div className="field">
                <label>Teléfono</label>
                <input name="phone" className="input" />
              </div>
              <div className="field">
                <label>Correo</label>
                <input name="email" type="email" className="input" />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="submit" className="btn btn-primary">
                Guardar Cliente
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: Nuevo Proveedor ──────────────────────────────── */}
      {supplierModalOpen && (
        <div className="modal-backdrop">
          <form
            className="modal-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await apiFetch('/suppliers', {
                method: 'POST',
                body: {
                  company: fd.get('company'),
                  contactName: fd.get('contactName'),
                  phone: fd.get('phone'),
                  email: fd.get('email'),
                  category: fd.get('category'),
                  leadDays: Number(fd.get('leadDays')) || 5,
                },
              });
              setSupplierModalOpen(false);
              await loadOrganizationData();
              showToast('Proveedor guardado');
            }}
          >
            <div className="card-head">
              <h3 className="card-title">Registrar Proveedor / Marca</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSupplierModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="form-grid">
              <div className="field full">
                <label>Empresa o Marca</label>
                <input name="company" required className="input" />
              </div>
              <div className="field">
                <label>Persona de contacto</label>
                <input name="contactName" className="input" />
              </div>
              <div className="field">
                <label>Teléfono</label>
                <input name="phone" className="input" />
              </div>
              <div className="field">
                <label>Línea principal</label>
                <input name="category" className="input" placeholder="Textil / Denim / Calzado" />
              </div>
              <div className="field">
                <label>Tiempo entrega (días)</label>
                <input name="leadDays" type="number" defaultValue="5" className="input num" />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="submit" className="btn btn-primary">
                Guardar Proveedor
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: Movimiento de Caja (Ingreso / Gasto) ─────────── */}
      {txModalOpen && (
        <div className="modal-backdrop">
          <form
            className="modal-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await apiFetch('/transactions', {
                method: 'POST',
                body: {
                  txType: fd.get('txType'),
                  category: fd.get('category'),
                  description: fd.get('description'),
                  amountUSD: Number(fd.get('amountUSD')),
                  paymentMethod: fd.get('paymentMethod'),
                  bcvRate,
                },
              });
              setTxModalOpen(false);
              await loadOrganizationData();
              showToast('Movimiento registrado en caja');
            }}
          >
            <div className="card-head">
              <h3 className="card-title">Registrar Movimiento Financiero</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTxModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Tipo</label>
                <select name="txType" className="select">
                  <option value="Egreso">Egreso / Gasto Operativo</option>
                  <option value="Ingreso">Ingreso Extraordinario</option>
                </select>
              </div>
              <div className="field">
                <label>Categoría</label>
                <select name="category" className="select">
                  <option>Alquiler y Servicios</option>
                  <option>Compra de Mercancía</option>
                  <option>Nómina y Comisiones</option>
                  <option>Insumos y Empaques</option>
                  <option>Aporte / Base de Caja</option>
                </select>
              </div>
              <div className="field full">
                <label>Concepto / Descripción</label>
                <input name="description" required className="input" placeholder="Ej. Pago servicio eléctrico local" />
              </div>
              <div className="field">
                <label>Monto en USD ($)</label>
                <input name="amountUSD" type="number" step="0.01" min="0.01" required className="input num" />
              </div>
              <div className="field">
                <label>Método</label>
                <select name="paymentMethod" className="select">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="submit" className="btn btn-primary">
                Guardar Movimiento
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: Nuevo Usuario del Negocio ────────────────────── */}
      {userModalOpen && (
        <div className="modal-backdrop">
          <form
            className="modal-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              try {
                await apiFetch('/users', {
                  method: 'POST',
                  body: {
                    name: fd.get('name'),
                    username: fd.get('username'),
                    password: fd.get('password'),
                    role: fd.get('role'),
                  },
                });
                setUserModalOpen(false);
                await loadOrganizationData();
                showToast('Usuario creado para esta organización');
              } catch (err) {
                showToast(err.message);
              }
            }}
          >
            <div className="card-head">
              <h3 className="card-title">Agregar Integrante al Equipo</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUserModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="form-grid">
              <div className="field full">
                <label>Nombre y Apellido</label>
                <input name="name" required className="input" placeholder="Ej. Camila Rojas (Caja 2)" />
              </div>
              <div className="field">
                <label>Usuario de acceso</label>
                <input name="username" required className="input" placeholder="caja2" />
              </div>
              <div className="field">
                <label>Rol</label>
                <select name="role" className="select">
                  <option value="cashier">Cajero / Vendedor</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="field full">
                <label>Contraseña inicial</label>
                <input name="password" type="password" required minLength="4" className="input" placeholder="Mínimo 4 caracteres" />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="submit" className="btn btn-primary">
                Crear Usuario
              </button>
            </div>
          </form>
        </div>
      )}

      {toastMsg && <div className="vm-toast">{toastMsg}</div>}
    </div>
  );
}
