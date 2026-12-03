import { Router } from 'express';
import { authenticate, requirePermiso } from '../../middleware/auth';
import { ah, id } from '../../utils/http';
import * as S from './desempeno.service';
const r = Router(); r.use(authenticate, requirePermiso('desempeno'));
r.get('/', ah(async (req, res) => res.json(await S.listar(req.query.idEmpleado ? id(req.query.idEmpleado) : undefined))));
r.post('/', ah(async (req, res) => res.status(201).json(await S.registrar(req.body, req.user!.id))));
export default r;
