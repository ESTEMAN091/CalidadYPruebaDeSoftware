import { Router } from 'express';
import { authenticate, requirePermiso } from '../../middleware/auth';
import { ah, id } from '../../utils/http';
import * as S from './estructura.service';

export const estructura = Router();
estructura.use(authenticate);
// lectura disponible para cualquier usuario autenticado (listas desplegables); escritura solo con permiso
estructura.get('/departamentos', ah(async (_q, res) => res.json(await S.listarDeptos())));
estructura.get('/cargos', ah(async (_q, res) => res.json(await S.listarCargos())));
const w = requirePermiso('estructura');
estructura.post('/departamentos', w, ah(async (req, res) => res.status(201).json(await S.crearDepto(req.body))));
estructura.put('/departamentos/:id', w, ah(async (req, res) => { await S.editarDepto(id(req.params.id), req.body); res.json({ ok: true }); }));
estructura.delete('/departamentos/:id', w, ah(async (req, res) => { await S.eliminarDepto(id(req.params.id)); res.json({ ok: true }); }));
estructura.post('/cargos', w, ah(async (req, res) => res.status(201).json(await S.crearCargo(req.body))));
estructura.put('/cargos/:id', w, ah(async (req, res) => { await S.editarCargo(id(req.params.id), req.body); res.json({ ok: true }); }));
estructura.delete('/cargos/:id', w, ah(async (req, res) => { await S.eliminarCargo(id(req.params.id)); res.json({ ok: true }); }));

export const contratos = Router();
contratos.use(authenticate, requirePermiso('estructura'));
contratos.get('/', ah(async (req, res) => res.json(await S.listarContratos(req.query.idEmpleado ? id(req.query.idEmpleado) : undefined))));
contratos.post('/', ah(async (req, res) => res.status(201).json(await S.crearContrato(req.body, req.user!.id))));
contratos.put('/:id', ah(async (req, res) => { await S.editarContrato(id(req.params.id), req.body, req.user!.id); res.json({ ok: true }); }));
contratos.post('/:id/finalizar', ah(async (req, res) => { await S.finalizarContrato(id(req.params.id), req.user!.id); res.json({ ok: true }); }));
