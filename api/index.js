import { ensureSchema } from '../database.js';
import app from '../server.js';

let initialized = false;

export default async function handler(req, res) {
  if (!initialized) {
    try {
      await ensureSchema();
      initialized = true;
    } catch (e) {
      console.error('Database initialization error:', e);
      res.status(500).json({ error: 'No se pudo inicializar el esquema de base de datos' });
      return;
    }
  }
  return app(req, res);
}
