import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, Store, Building2, MapPin, ArrowLeft, Shirt, Briefcase } from 'lucide-react';

export default function LoginPage({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [registerType, setRegisterType] = useState('business');
  const [sector, setSector] = useState('boutique');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [regForm, setRegForm] = useState({
    username: '',
    name: '',
    password: '',
    orgName: '',
    location: '',
  });

  const submitLogin = async (usernameVal, passwordVal) => {
    setError('');
    if (!usernameVal.trim()) {
      setError('Ingresa tu nombre de usuario');
      return;
    }
    if (!passwordVal) {
      setError('Ingresa tu contraseña');
      return;
    }
    setSubmitting(true);
    try {
      const result = await onLogin(usernameVal.trim(), passwordVal);
      if (result && result.error) setError(result.error);
    } catch {
      setError('No fue posible conectar con el servidor');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    submitLogin(loginForm.username, loginForm.password);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!regForm.orgName.trim()) {
      setError('El nombre de la organización es obligatorio');
      return;
    }
    if (registerType === 'collection-center' && !regForm.location.trim()) {
      setError('Indica la ubicación del centro');
      return;
    }
    if (!regForm.username.trim()) {
      setError('Define un nombre de usuario');
      return;
    }
    if (!regForm.name.trim()) {
      setError('Ingresa el nombre del responsable');
      return;
    }
    if (!regForm.password || regForm.password.length < 4) {
      setError('La contraseña requiere mínimo 4 caracteres');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onRegister({
        username: regForm.username.trim(),
        name: regForm.name.trim(),
        password: regForm.password,
        orgType: registerType,
        sector: registerType === 'business' ? sector : 'general',
        orgName: regForm.orgName.trim(),
        location: regForm.location.trim(),
      });
      if (result && result.error) setError(result.error);
    } catch {
      setError('No fue posible completar el registro');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen">
      {/* Panel Institucional Negro Versal (#0A0A0A) */}
      <aside className="auth-brand-panel">
        <div>
          <img
            src="/brand/VERSAL_Manager_Oscuro.png"
            alt="VERSAL | MANAGER"
            style={{ height: '30px', width: 'auto', minWidth: '170px', objectFit: 'contain' }}
          />
        </div>

        <div style={{ maxWidth: '460px', margin: '36px 0' }}>
          <div className="overline" style={{ color: '#4D8BFF', marginBottom: '12px' }}>
            ADMINISTRACIÓN Y GESTIÓN EMPRESARIAL
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(26px, 3vw, 36px)',
              fontWeight: 700,
              lineHeight: 1.14,
              letterSpacing: '-0.025em',
              color: '#FFFFFF',
            }}
          >
            Orden administrativo, visibilidad operativa y control de gestión.
          </h1>
          <p style={{ marginTop: '16px', fontSize: '15px', lineHeight: 1.6, color: '#A0A6B1' }}>
            Administra ventas en doble moneda, inventario multi-almacén, apartados, cierres de caja, clientes y finanzas desde un entorno claro y adaptable a la realidad de tu negocio.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', borderTop: '1px solid #1F2329', paddingTop: '20px' }}>
          <span className="editorial-quote" style={{ fontSize: '18px', color: '#FFFFFF' }}>
            «Soluciones que evolucionan contigo.»
          </span>
          <span style={{ fontSize: '12px', color: '#8C93A0' }}>VERSAL</span>
        </div>

        <img src="/brand/VERSAL_Isotipo_Oscuro.png" alt="" aria-hidden="true" className="auth-Watermark" />
      </aside>

      {/* Panel de Acceso */}
      <main className="auth-form-panel">
        <div className="auth-card">
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <img
                  src="/brand/VERSAL_Manager_Claro.png"
                  alt="VERSAL | MANAGER"
                  style={{ height: '24px', width: 'auto', minWidth: '160px', objectFit: 'contain', marginBottom: '18px' }}
                />
                <h2 style={{ fontSize: '21px', fontWeight: 600 }}>Iniciar sesión</h2>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Ingresa con las credenciales de tu organización.
                </p>
              </div>

              {error && (
                <div className="badge badge-error" style={{ padding: '8px 12px', fontSize: '12.5px' }}>
                  {error}
                </div>
              )}

              <div className="field">
                <label>Usuario</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className="input"
                    style={{ paddingLeft: '36px' }}
                    placeholder="Ej. admin"
                    value={loginForm.username}
                    onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                    autoFocus
                  />
                </div>
              </div>

              <div className="field">
                <label>Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input"
                    style={{ paddingLeft: '36px', paddingRight: '38px' }}
                    placeholder="Contraseña"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '10px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '42px' }} disabled={submitting}>
                {submitting ? 'Verificando…' : 'Entrar a Versal Manager'}
              </button>

              <button
                type="button"
                className="btn btn-outline"
                style={{ width: '100%' }}
                disabled={submitting}
                onClick={() => {
                  setLoginForm({ username: 'admin', password: 'admin123' });
                  submitLogin('admin', 'admin123');
                }}
              >
                Entrar a Boutique Demo (admin / admin123)
              </button>

              <div style={{ textAlign: 'center', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>¿Nuevo negocio? </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register-type');
                    setError('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--versal-blue-accent-text)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  Registrar organización
                </button>
              </div>
            </form>
          )}

          {mode === 'register-type' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
                onClick={() => setMode('login')}
              >
                <ArrowLeft size={15} /> Volver al acceso
              </button>

              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Tipo de organización</h2>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Cada organización mantiene usuarios, almacenes y operaciones completamente aislados.
                </p>
              </div>

              <button
                type="button"
                className="product-tile"
                onClick={() => {
                  setRegisterType('business');
                  setSector('boutique');
                  setMode('register-form');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'var(--versal-blue-soft)', color: 'var(--versal-blue)', display: 'grid', placeItems: 'center' }}>
                    <Shirt size={20} />
                  </div>
                  <div>
                    <div className="tile-title" style={{ marginTop: 0 }}>Tienda de Ropa / Boutique</div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      POS por tallas y colores, apartados, almacenes, clientes y caja.
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                className="product-tile"
                onClick={() => {
                  setRegisterType('business');
                  setSector('general');
                  setMode('register-form');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'var(--surface-subtle)', color: 'var(--text-primary)', display: 'grid', placeItems: 'center' }}>
                    <Briefcase size={20} />
                  </div>
                  <div>
                    <div className="tile-title" style={{ marginTop: 0 }}>Comercio / Empresa General</div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      Control comercial, inventario multi-sede, facturación y cierres.
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                className="product-tile"
                onClick={() => {
                  setRegisterType('collection-center');
                  setSector('general');
                  setMode('register-form');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'var(--surface-subtle)', color: 'var(--text-primary)', display: 'grid', placeItems: 'center' }}>
                    <Building2 size={20} />
                  </div>
                  <div>
                    <div className="tile-title" style={{ marginTop: 0 }}>Centro de Acopio</div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      Recepción de lotes, clasificación por almacén y despachos.
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {mode === 'register-form' && (
            <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
                onClick={() => setMode('register-type')}
              >
                <ArrowLeft size={15} /> Cambiar tipo
              </button>

              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 600 }}>
                  {registerType === 'collection-center'
                    ? 'Registrar Centro de Acopio'
                    : sector === 'boutique'
                    ? 'Registrar Tienda de Ropa'
                    : 'Registrar Negocio'}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Configura los datos principales de acceso.
                </p>
              </div>

              {error && (
                <div className="badge badge-error" style={{ padding: '8px 12px', fontSize: '12.5px' }}>
                  {error}
                </div>
              )}

              <div className="field">
                <label>Nombre comercial</label>
                <div style={{ position: 'relative' }}>
                  <Store size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className="input"
                    style={{ paddingLeft: '36px' }}
                    placeholder="Ej. Boutique Versal Centro"
                    value={regForm.orgName}
                    onChange={(e) => setRegForm({ ...regForm, orgName: e.target.value })}
                    autoFocus
                  />
                </div>
              </div>

              {registerType === 'collection-center' && (
                <div className="field">
                  <label>Ubicación / Sede</label>
                  <div style={{ position: 'relative' }}>
                    <MapPin size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      className="input"
                      style={{ paddingLeft: '36px' }}
                      placeholder="Ciudad, Estado"
                      value={regForm.location}
                      onChange={(e) => setRegForm({ ...regForm, location: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="form-grid">
                <div className="field">
                  <label>Usuario de acceso</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="usuario"
                    value={regForm.username}
                    onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Responsable</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Nombre y apellido"
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Contraseña</label>
                <input
                  type="password"
                  className="input"
                  placeholder="Mínimo 4 caracteres"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '42px', marginTop: '4px' }} disabled={submitting}>
                {submitting ? 'Creando entorno…' : 'Crear Cuenta e Ingresar'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
