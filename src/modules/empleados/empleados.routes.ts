import { Router } from 'express';
import { authenticate, requirePermiso } from '../../middleware/auth';
import { ah, id, HttpError } from '../../utils/http';
import * as S from './empleados.service';
const r = Router(); r.use(authenticate);

r.get('/yo', requirePermiso('autoservicio'), ah(async (req, res) => res.json(await S.ficha(req.user!.idEmpleado!))));
r.get('/incapacidades', requirePermiso('personal'), ah(async (req, res) => res.json(await S.listarIncapacidades(req.query.idEmpleado ? id(req.query.idEmpleado) : undefined))));
r.post('/incapacidades', requirePermiso('personal'), ah(async (req, res) => res.status(201).json(await S.registrarIncapacidad(req.body, req.user!.id))));
r.get('/incapacidades/:id/archivo', requirePermiso('personal'), ah(async (req, res) => {
  const a = await S.archivoIncapacidad(id(req.params.id));
  res.setHeader('Content-Type', a.archivo_mime); res.setHeader('Content-Disposition', `attachment; filename="${a.archivo_nombre}"`); res.send(a.archivo);
}));
r.get('/', requirePermiso('personal'), ah(async (req, res) => res.json(await S.buscar(req.query))));
r.post('/', requirePermiso('personal'), ah(async (req, res) => res.status(201).json(await S.crear(req.body, req.user!.id))));
r.get('/:id', ah(async (req, res) => {     // el empleado solo puede ver su propia ficha (HU-04 CA-3)
  const n = id(req.params.id);
  if (!req.user!.permisos.includes('personal') && n !== req.user!.idEmpleado) throw new HttpError(403, 'No tiene permiso para ver esta ficha');
  res.json(await S.ficha(n));
}));
r.put('/:id', requirePermiso('personal'), ah(async (req, res) => res.json(await S.actualizar(id(req.params.id), req.body, req.user!.id))));
r.post('/:id/baja', requirePermiso('personal'), ah(async (req, res) => res.json(await S.darDeBaja(id(req.params.id), req.body, req.user!.id))));
r.get('/:id/historial', requirePermiso('personal'), ah(async (req, res) => res.json(await S.historial(id(req.params.id)))));
export default r;
