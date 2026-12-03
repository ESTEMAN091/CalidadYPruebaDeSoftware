import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { rows } from '../../config/db';
import { config } from '../../config/config';
import { firmar } from '../../middleware/auth';
import { HttpError, passwordValida, requerir } from '../../utils/http';
import { enviarCorreo } from '../../utils/mailer';

const GENERICO = 'Credenciales incorrectas';

export async function login(correo: string, password: string) {
  if (!correo || !password) throw new HttpError(400, 'Ingrese correo y contraseña');
  const [u] = await rows(
    `SELECT u.*, r.nombre rol, r.permisos, e.nombre nombre_emp FROM usuario u
       JOIN rol r ON r.id_rol=u.id_rol LEFT JOIN empleado e ON e.id_usuario=u.id_usuario
      WHERE lower(u.correo)=lower($1)`, [correo]);
  if (!u || !u.activo) throw new HttpError(401, GENERICO);                                  // mensaje genérico (HU-01 CA-2)
  if (u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date())
    throw new HttpError(423, 'Cuenta bloqueada por 3 intentos fallidos. Intente de nuevo pasados 15 minutos.', 'BLOQUEADA');
  if (!(await bcrypt.compare(password, u.contrasena))) {
    const n = u.intentos_fallidos + 1;
    if (n >= 3) {                                                                           // HU-01 CA-3
      await rows(`UPDATE usuario SET intentos_fallidos=0, bloqueado_hasta=now()+interval '15 minutes' WHERE id_usuario=$1`, [u.id_usuario]);
      throw new HttpError(423, 'Cuenta bloqueada por 3 intentos fallidos. Intente de nuevo pasados 15 minutos.', 'BLOQUEADA');
    }
    await rows('UPDATE usuario SET intentos_fallidos=$2 WHERE id_usuario=$1', [u.id_usuario, n]);
    throw new HttpError(401, GENERICO);
  }
  await rows('UPDATE usuario SET intentos_fallidos=0, bloqueado_hasta=NULL WHERE id_usuario=$1', [u.id_usuario]);
  return {
    token: firmar(u.id_usuario),
    usuario: { id: u.id_usuario, correo: u.correo, nombre: u.nombre_emp || u.nombre, rol: u.rol, permisos: u.permisos, debeCambiarPassword: u.debe_cambiar_password },
  };
}

export async function recuperar(correo: string) {          // CU-02: respuesta siempre genérica
  const [u] = await rows('SELECT id_usuario FROM usuario WHERE lower(correo)=lower($1) AND activo', [correo || '']);
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await rows(`UPDATE usuario SET reset_token_hash=$2, reset_expira=now()+interval '30 minutes' WHERE id_usuario=$1`, [u.id_usuario, hash]);
    await enviarCorreo(correo, 'Recuperación de contraseña - SGRH',
      `Use este enlace (vigente 30 minutos) para crear una nueva contraseña:\n${config.frontendUrl}/restablecer/${token}`);
  }
}

export async function restablecer(token: string, password: string) {
  if (!passwordValida(password)) throw new HttpError(400, 'La contraseña debe tener mínimo 8 caracteres, con letras y números', 'PASSWORD');
  const hash = crypto.createHash('sha256').update(token || '').digest('hex');
  const [u] = await rows('SELECT id_usuario, reset_expira FROM usuario WHERE reset_token_hash=$1', [hash]);
  if (!u || new Date(u.reset_expira) < new Date()) throw new HttpError(400, 'El enlace expiró o no es válido. Solicite uno nuevo.', 'ENLACE_EXPIRADO');
  await rows(`UPDATE usuario SET contrasena=$2, reset_token_hash=NULL, reset_expira=NULL, intentos_fallidos=0, bloqueado_hasta=NULL, debe_cambiar_password=false WHERE id_usuario=$1`,
    [u.id_usuario, await bcrypt.hash(password, 10)]);
}

export async function cambiarPassword(idUsuario: number, actual: string, nueva: string) {
  requerir({ actual, nueva }, ['actual', 'nueva']);
  if (!passwordValida(nueva)) throw new HttpError(400, 'La contraseña debe tener mínimo 8 caracteres, con letras y números', 'PASSWORD');
  const [u] = await rows('SELECT contrasena FROM usuario WHERE id_usuario=$1', [idUsuario]);
  if (!(await bcrypt.compare(actual, u.contrasena))) throw new HttpError(400, 'La contraseña actual no es correcta');
  await rows('UPDATE usuario SET contrasena=$2, debe_cambiar_password=false WHERE id_usuario=$1', [idUsuario, await bcrypt.hash(nueva, 10)]);
}
