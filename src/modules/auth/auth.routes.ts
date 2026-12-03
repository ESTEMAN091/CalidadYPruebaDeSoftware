import { Router } from 'express';
import { ah } from '../../utils/http';
import { authenticate } from '../../middleware/auth';
import * as S from './auth.service';
const r = Router();
r.post('/login', ah(async (req, res) => res.json(await S.login(req.body.correo, req.body.password))));
r.post('/recuperar', ah(async (req, res) => {
  await S.recuperar(req.body.correo);
  res.json({ message: 'Si el correo está registrado, recibirá un enlace para restablecer su contraseña.' });
}));
r.post('/restablecer', ah(async (req, res) => { await S.restablecer(req.body.token, req.body.password); res.json({ message: 'Contraseña actualizada. Ya puede ingresar.' }); }));
r.get('/yo', authenticate, ah(async (req, res) => res.json(req.user)));
r.post('/cambiar-password', authenticate, ah(async (req, res) => {
  await S.cambiarPassword(req.user!.id, req.body.actual, req.body.nueva); res.json({ message: 'Contraseña actualizada' });
}));
export default r;
