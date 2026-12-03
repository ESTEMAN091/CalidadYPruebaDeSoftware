import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { ah, id } from '../../utils/http';
import * as S from './notificaciones.service';
const r = Router(); r.use(authenticate);
r.get('/', ah(async (req, res) => res.json(await S.listar(req.user!.id))));
r.post('/leer-todas', ah(async (req, res) => { await S.leerTodas(req.user!.id); res.json({ ok: true }); }));
r.post('/:id/leer', ah(async (req, res) => { await S.leer(req.user!.id, id(req.params.id)); res.json({ ok: true }); }));
export default r;
