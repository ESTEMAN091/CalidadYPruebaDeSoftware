import { Router } from 'express';
import { authenticate, requirePermiso } from '../../middleware/auth';
import { ah, id, HttpError } from '../../utils/http';
import * as S from './reportes.service';
import { aExcel, aPdf } from './exportar';
export const reportes = Router(); reportes.use(authenticate);
reportes.get('/resumen', requirePermiso('reportes'), ah(async (_q, res) => res.json(await S.resumen())));
reportes.get('/:tipo', requirePermiso('reportes'), ah(async (req, res) => {
  const rep = await S.generar(req.params.tipo, req.query);
  const formato = String(req.query.formato || 'json');
  if (!rep.filas.length) { if (formato === 'json') return res.json({ ...rep, vacio: true }); throw new HttpError(404, 'No hay datos en el rango seleccionado'); }   // CA-3
  if (formato === 'xlsx') {
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.tipo}.xlsx"`); return res.send(await aExcel(rep));
  }
  if (formato === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf'); res.setHeader('Content-Disposition', `attachment; filename="${req.params.tipo}.pdf"`);
    const d = aPdf(rep); d.pipe(res); return d.end();
  }
  res.json({ ...rep, vacio: false });
}));

export const historial = Router(); historial.use(authenticate);   // empleado: solo el propio; administrador: cualquiera
historial.get('/:tipo', ah(async (req, res) => {
  const esAdmin = req.user!.permisos.includes('personal');
  const idEmp = esAdmin && req.query.idEmpleado ? id(req.query.idEmpleado) : req.user!.idEmpleado;
  if (!idEmp) throw new HttpError(403, 'No hay un empleado asociado a este usuario');
  res.json(await S.historial(req.params.tipo, idEmp, req.query));
}));
