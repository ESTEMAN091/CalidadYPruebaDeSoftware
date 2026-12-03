import { rows } from '../../config/db';
import { MODULOS } from '../../config/config';
import { HttpError, requerir } from '../../utils/http';

function validar(b: any) {
  requerir(b, ['nombre']);
  if (!Array.isArray(b.permisos) || b.permisos.length === 0) throw new HttpError(400, 'El rol debe tener al menos un permiso', 'SIN_PERMISOS');   // HU-02 CA-2
  if (b.permisos.some((p: string) => !MODULOS.includes(p))) throw new HttpError(400, 'Permiso no válido');
}
export const modulos = () => MODULOS;
export const listar = () => rows(`SELECT r.id_rol, r.nombre, r.permisos, (SELECT count(*) FROM usuario u WHERE u.id_rol=r.id_rol AND u.activo) usuarios FROM rol r ORDER BY r.nombre`);
export async function crear(b: any) { validar(b); return (await rows('INSERT INTO rol(nombre,permisos) VALUES($1,$2) RETURNING id_rol', [b.nombre.trim(), JSON.stringify(b.permisos)]))[0]; }
export async function editar(id: number, b: any) {
  validar(b);
  const r = await rows('UPDATE rol SET nombre=$2, permisos=$3 WHERE id_rol=$1 RETURNING id_rol', [id, b.nombre.trim(), JSON.stringify(b.permisos)]);
  if (!r.length) throw new HttpError(404, 'Rol no encontrado');
}
export async function eliminar(id: number) {
  const [c] = await rows('SELECT count(*) n FROM usuario WHERE id_rol=$1 AND activo', [id]);
  if (c.n > 0) throw new HttpError(409, 'No se puede eliminar un rol con usuarios activos. Reasígnelos primero.', 'ROL_EN_USO');   // HU-02 CA-3
  await rows('DELETE FROM rol WHERE id_rol=$1', [id]);
}
