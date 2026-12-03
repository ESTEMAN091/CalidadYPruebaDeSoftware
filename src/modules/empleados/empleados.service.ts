import bcrypt from 'bcryptjs';
import { pool, rows, tx } from '../../config/db';
import { HttpError, requerir, esFecha, validarSalario, generarPassword } from '../../utils/http';
import { auditar } from '../auditoria';

const BASE = `SELECT e.id_empleado, e.nombre, e.documento, e.telefono, e.estado, e.fecha_ingreso, e.saldo_vacaciones,
       e.fecha_retiro, e.motivo_retiro, u.correo, ct.id_contrato, ct.id_departamento, ct.id_cargo, ct.salario_pactado, ct.tipo_contrato,
       d.nombre departamento, c.nombre cargo
  FROM empleado e JOIN usuario u ON u.id_usuario=e.id_usuario
  LEFT JOIN contrato ct ON ct.id_empleado=e.id_empleado AND ct.estado='vigente'
  LEFT JOIN departamento d ON d.id_departamento=ct.id_departamento
  LEFT JOIN cargo c ON c.id_cargo=ct.id_cargo`;

export async function buscar(f: any) {   // HU-04
  const q = f.q ? String(f.q).trim() : null;
  return rows(`${BASE} WHERE ($1::text IS NULL OR e.nombre ILIKE '%'||$1||'%' OR e.documento ILIKE '%'||$1||'%' OR c.nombre ILIKE '%'||$1||'%' OR d.nombre ILIKE '%'||$1||'%')
      AND ($2::int IS NULL OR ct.id_departamento=$2) AND ($3::int IS NULL OR ct.id_cargo=$3) AND ($4::text IS NULL OR e.estado=$4)
      ORDER BY e.nombre`, [q || null, f.idDepartamento || null, f.idCargo || null, f.estado || null]);
}

export async function ficha(id: number) {
  const [e] = await rows(`${BASE} WHERE e.id_empleado=$1`, [id]);
  if (!e) throw new HttpError(404, 'No existe el registro del empleado');
  const [p] = await rows(`SELECT count(*) n FROM vacacion_permiso v JOIN contrato c USING(id_contrato) WHERE c.id_empleado=$1 AND v.estado='pendiente'`, [id]);
  return { ...e, solicitudesPendientes: p.n };
}

async function validarCargoDepto(idDepartamento: number, idCargo: number, db: any = undefined) {
  const [c] = await rows('SELECT 1 FROM cargo WHERE id_cargo=$1 AND id_departamento=$2', [idCargo, idDepartamento], db);
  if (!c) throw new HttpError(400, 'El cargo no pertenece al departamento elegido', 'CARGO_DEPTO');
}

export async function crear(b: any, uid: number) {   // CU-03: empleado + usuario + contrato en una sola transacción
  requerir(b, ['nombre', 'documento', 'correo', 'fechaIngreso', 'idDepartamento', 'idCargo', 'tipoContrato', 'salarioPactado']);
  validarSalario(b.salarioPactado);
  if (!esFecha(b.fechaIngreso)) throw new HttpError(400, 'Fecha de ingreso inválida');
  if (!/^\S+@\S+\.\S+$/.test(b.correo)) throw new HttpError(400, 'Correo inválido');
  await validarCargoDepto(b.idDepartamento, b.idCargo);
  return tx(async (c) => {
    if ((await rows('SELECT 1 FROM empleado WHERE documento=$1', [String(b.documento).trim()], c)).length)
      throw new HttpError(409, 'El número de documento ya existe', 'DOC_DUPLICADO');            // HU-03 CA-2
    if ((await rows('SELECT 1 FROM usuario WHERE lower(correo)=lower($1)', [b.correo], c)).length) throw new HttpError(409, 'El correo ya está registrado', 'CORREO_DUPLICADO');
    const clave = generarPassword();                                                            // contraseña temporal única por usuario
    const [rol] = b.idRol ? [{ id_rol: b.idRol }] : await rows(`SELECT id_rol FROM rol WHERE nombre='Empleado'`, [], c);
    const [u] = await rows(`INSERT INTO usuario(nombre,correo,contrasena,id_rol,debe_cambiar_password) VALUES($1,$2,$3,$4,true) RETURNING id_usuario`,
      [b.nombre.trim(), b.correo.trim(), await bcrypt.hash(clave, 10), rol.id_rol], c);
    const [e] = await rows(`INSERT INTO empleado(id_usuario,nombre,documento,telefono,fecha_ingreso) VALUES($1,$2,$3,$4,$5) RETURNING id_empleado`,
      [u.id_usuario, b.nombre.trim(), String(b.documento).trim(), b.telefono || null, b.fechaIngreso], c);
    await rows(`INSERT INTO contrato(id_empleado,id_departamento,id_cargo,tipo_contrato,salario_pactado,fecha_inicio,fecha_fin) VALUES($1,$2,$3,$4,$5,$6,$7)`,
      [e.id_empleado, b.idDepartamento, b.idCargo, b.tipoContrato, b.salarioPactado, b.fechaInicio || b.fechaIngreso, b.fechaFin || null], c);
    await auditar(c, uid, 'empleado', e.id_empleado, 'crear', null, { nombre: b.nombre, documento: b.documento });
    return { idEmpleado: e.id_empleado, passwordTemporal: clave, mensaje: 'Empleado registrado correctamente' };
  });
}

export async function actualizar(id: number, b: any, uid: number) {   // CU-04 + historial (HU-03 CA-3)
  requerir(b, ['nombre', 'documento']);
  return tx(async (c) => {
    const [ant] = await rows(`SELECT e.nombre, e.documento, e.telefono, u.correo, ct.id_contrato, ct.id_cargo, ct.id_departamento
        FROM empleado e JOIN usuario u USING(id_usuario) LEFT JOIN contrato ct ON ct.id_empleado=e.id_empleado AND ct.estado='vigente'
        WHERE e.id_empleado=$1 FOR UPDATE OF e`, [id], c);
    if (!ant) throw new HttpError(404, 'No existe el registro del empleado');
    if ((await rows('SELECT 1 FROM empleado WHERE documento=$1 AND id_empleado<>$2', [String(b.documento).trim(), id], c)).length)
      throw new HttpError(409, 'El número de documento ya existe', 'DOC_DUPLICADO');
    const nuevo: any = { nombre: b.nombre.trim(), documento: String(b.documento).trim(), telefono: b.telefono || null, correo: b.correo || ant.correo,
      id_cargo: b.idCargo ?? ant.id_cargo, id_departamento: b.idDepartamento ?? ant.id_departamento };
    await rows('UPDATE empleado SET nombre=$2, documento=$3, telefono=$4 WHERE id_empleado=$1', [id, nuevo.nombre, nuevo.documento, nuevo.telefono], c);
    await rows('UPDATE usuario SET nombre=$2, correo=$3 WHERE id_usuario=(SELECT id_usuario FROM empleado WHERE id_empleado=$1)', [id, nuevo.nombre, nuevo.correo], c);
    if (ant.id_contrato && (nuevo.id_cargo !== ant.id_cargo || nuevo.id_departamento !== ant.id_departamento)) {
      await validarCargoDepto(nuevo.id_departamento, nuevo.id_cargo, c);
      await rows('UPDATE contrato SET id_cargo=$2, id_departamento=$3 WHERE id_contrato=$1', [ant.id_contrato, nuevo.id_cargo, nuevo.id_departamento], c);
    }
    const { id_contrato, ...antes } = ant;
    await auditar(c, uid, 'empleado', id, 'editar', antes, nuevo);
    return { mensaje: 'Cambios guardados correctamente' };
  });
}

export async function darDeBaja(id: number, b: any, uid: number) {   // CU-05 (baja lógica)
  requerir(b, ['motivo', 'fechaRetiro']);
  if (!esFecha(b.fechaRetiro)) throw new HttpError(400, 'Fecha de retiro inválida');
  return tx(async (c) => {
    const [e] = await rows(`SELECT id_empleado, id_usuario, estado FROM empleado WHERE id_empleado=$1 FOR UPDATE`, [id], c);
    if (!e) throw new HttpError(404, 'No existe el registro del empleado');
    if (e.estado === 'inactivo') throw new HttpError(409, 'El empleado ya está inactivo');
    await rows(`UPDATE empleado SET estado='inactivo', fecha_retiro=$2, motivo_retiro=$3 WHERE id_empleado=$1`, [id, b.fechaRetiro, b.motivo], c);
    await rows('UPDATE usuario SET activo=false WHERE id_usuario=$1', [e.id_usuario], c);           // no puede iniciar sesión
    await rows(`UPDATE contrato SET estado='finalizado', fecha_fin=GREATEST(fecha_inicio,$2::date) WHERE id_empleado=$1 AND estado='vigente'`, [id, b.fechaRetiro], c);
    await auditar(c, uid, 'empleado', id, 'baja', { estado: 'activo' }, { estado: 'inactivo', motivo: b.motivo });
    return { mensaje: 'Empleado dado de baja. Su historial se conserva.' };
  });
}

export const historial = (id: number) => rows(
  `SELECT a.id_auditoria, a.accion, a.antes, a.despues, a.fecha, u.nombre usuario FROM auditoria a LEFT JOIN usuario u USING(id_usuario)
    WHERE a.entidad='empleado' AND a.id_entidad=$1 ORDER BY a.fecha DESC`, [id]);

// Incapacidades médicas (HU-11)
const EXT: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
export async function registrarIncapacidad(b: any, uid: number) {
  requerir(b, ['idEmpleado', 'tipo', 'fechaInicio', 'fechaFin', 'archivoNombre', 'archivoBase64']);
  if (!esFecha(b.fechaInicio) || !esFecha(b.fechaFin) || b.fechaFin < b.fechaInicio) throw new HttpError(400, 'Fechas inválidas');
  const ext = String(b.archivoNombre).split('.').pop()!.toLowerCase();
  if (!EXT[ext]) throw new HttpError(400, 'Formato de archivo no permitido (use PDF, PNG o JPG)', 'FORMATO');
  const buf = Buffer.from(String(b.archivoBase64), 'base64');
  if (!buf.length || buf.length > 5 * 1024 * 1024) throw new HttpError(400, 'El archivo está vacío o supera 5 MB');
  const [r] = await rows(`INSERT INTO incapacidad(id_empleado,tipo,fecha_inicio,fecha_fin,archivo_nombre,archivo_mime,archivo) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id_incapacidad`,
    [b.idEmpleado, b.tipo, b.fechaInicio, b.fechaFin, b.archivoNombre, EXT[ext], buf]);
  await auditar(pool, uid, 'empleado', b.idEmpleado, 'incapacidad', null, { tipo: b.tipo, desde: b.fechaInicio, hasta: b.fechaFin });
  return r;
}
export const listarIncapacidades = (idEmpleado?: number) => rows(
  `SELECT i.id_incapacidad, i.id_empleado, e.nombre empleado, i.tipo, i.fecha_inicio, i.fecha_fin, i.archivo_nombre
     FROM incapacidad i JOIN empleado e USING(id_empleado) WHERE ($1::int IS NULL OR i.id_empleado=$1) ORDER BY i.fecha_inicio DESC`, [idEmpleado || null]);
export async function archivoIncapacidad(id: number) {
  const [a] = await rows('SELECT archivo, archivo_nombre, archivo_mime FROM incapacidad WHERE id_incapacidad=$1', [id]);
  if (!a) throw new HttpError(404, 'Archivo no encontrado'); return a;
}
