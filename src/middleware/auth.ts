import { RequestHandler, ErrorRequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { rows } from '../config/db';
import { ah, HttpError } from '../utils/http';

export interface AuthUser { id: number; correo: string; nombre: string; rol: string; permisos: string[]; idEmpleado: number | null; }
declare global { namespace Express { interface Request { user?: AuthUser } } }

export const firmar = (id: number) => jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: config.jwtExpira as any });

export const authenticate: RequestHandler = ah(async (req, res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) throw new HttpError(401, 'No autenticado');
  let payload: any;
  try { payload = jwt.verify(h.slice(7), config.jwtSecret); } catch { throw new HttpError(401, 'Sesión expirada. Ingrese de nuevo.'); }
  const [u] = await rows(
    `SELECT u.id_usuario, u.correo, u.nombre, r.nombre rol, r.permisos, e.id_empleado
       FROM usuario u JOIN rol r ON r.id_rol=u.id_rol LEFT JOIN empleado e ON e.id_usuario=u.id_usuario
      WHERE u.id_usuario=$1 AND u.activo`, [payload.sub]);
  if (!u) throw new HttpError(401, 'Sesión no válida');
  req.user = { id: u.id_usuario, correo: u.correo, nombre: u.nombre, rol: u.rol, permisos: u.permisos, idEmpleado: u.id_empleado };
  res.setHeader('X-New-Token', firmar(u.id_usuario));   // renovación deslizante: 15 min sin actividad cierra la sesión
  next();
});

export const requirePermiso = (...mods: string[]): RequestHandler => (req, _res, next) => {
  if (req.user && mods.some((m) => req.user!.permisos.includes(m))) return next();
  next(new HttpError(403, 'No tiene permiso para acceder a este módulo', 'SIN_PERMISO'));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, code: err.code });
  if (err?.code === '23505') return res.status(409).json({ message: 'Ya existe un registro con esos datos', code: 'DUPLICADO' });
  if (err?.code === '23503') return res.status(409).json({ message: 'El registro está relacionado con otros datos', code: 'RELACIONADO' });
  console.error(err);
  res.status(500).json({ message: 'Error interno del servidor' });
};
