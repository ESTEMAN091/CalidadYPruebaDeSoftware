import { Router } from 'express';
import { authenticate, requirePermiso } from '../../middleware/auth';
import { ah, id, HttpError } from '../../utils/http';
import * as S from './nomina.service';
const r = Router(); r.use(authenticate);
r.post('/calcular', requirePermiso('nomina'), ah(async (req, res) =>               // HU-07 CA-4: solo el administrador
  res.json(await S.liquidar(req.body.periodo, req.body.idEmpleado ? id(req.body.idEmpleado) : null, req.body.confirmar === true, req.user!.id))));
r.get('/', requirePermiso('nomina'), ah(async (req, res) => res.json(await S.listar(req.query.periodo as string))));
r.get('/mis-comprobantes', requirePermiso('autoservicio'), ah(async (req, res) => {
  if (!req.user!.idEmpleado) throw new HttpError(403, 'El usuario no tiene ficha de empleado');
  res.json(await S.misComprobantes(req.user!.idEmpleado));
}));
r.get('/:id/comprobante.pdf', ah(async (req, res) => {
  const { doc, nombre } = await S.comprobantePdf(id(req.params.id), req.user!);
  res.setHeader('Content-Type', 'application/pdf'); res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  doc.pipe(res); doc.end();
}));
export default r;
