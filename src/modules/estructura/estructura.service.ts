import { pool, rows, tx } from '../../config/db';
import { HttpError, requerir, esFecha, validarSalario } from '../../utils/http';
import { auditar } from '../auditoria';

// Departamentos
export const listarDeptos = () => rows(`SELECT d.*, (SELECT count(*) FROM contrato c WHERE c.id_departamento=d.id_departamento) contratos FROM departamento d ORDER BY nombre`);
export async function crearDepto(b: any) { requerir(b, ['nombre']); return (await rows('INSERT INTO departamento(nombre,descripcion) VALUES($1,$2) RETURNING *', [b.nombre.trim(), b.descripcion || null]))[0]; }
export async function editarDepto(id: number, b: any) { requerir(b, ['nombre']); await rows('UPDATE departamento SET nombre=$2, descripcion=$3 WHERE id_departamento=$1', [id, b.nombre.trim(), b.descripcion || null]); }
export async function eliminarDepto(id: number) {
  const [c] = await rows('SELECT (SELECT count(*) FROM contrato WHERE id_departamento=$1) + (SELECT count(*) FROM cargo WHERE id_departamento=$1) n', [id]);
  if (c.n > 0) throw new HttpError(409, 'No se puede eliminar: el departamento tiene empleados o cargos registrados', 'EN_USO');   // HU-06 CA-3
  await rows('DELETE FROM departamento WHERE id_departamento=$1', [id]);
}
// Cargos
export const listarCargos = () => rows(`SELECT c.*, d.nombre departamento, (SELECT count(*) FROM contrato k WHERE k.id_cargo=c.id_cargo) contratos FROM cargo c JOIN departamento d USING(id_departamento) ORDER BY d.nombre, c.nombre`);
export async function crearCargo(b: any) { requerir(b, ['nombre', 'idDepartamento']); return (await rows('INSERT INTO cargo(id_departamento,nombre,descripcion) VALUES($1,$2,$3) RETURNING *', [b.idDepartamento, b.nombre.trim(), b.descripcion || null]))[0]; }
export async function editarCargo(id: number, b: any) { requerir(b, ['nombre']); await rows('UPDATE cargo SET nombre=$2, descripcion=$3 WHERE id_cargo=$1', [id, b.nombre.trim(), b.descripcion || null]); }
export async function eliminarCargo(id: number) {
  const [c] = await rows('SELECT count(*) n FROM contrato WHERE id_cargo=$1', [id]);
  if (c.n > 0) throw new HttpError(409, 'No se puede eliminar: el cargo tiene empleados registrados', 'EN_USO');
  await rows('DELETE FROM cargo WHERE id_cargo=$1', [id]);
}
// Contratos (HU-06)
export const listarContratos = (idEmpleado?: number) => rows(
  `SELECT ct.*, e.nombre empleado, d.nombre departamento, c.nombre cargo FROM contrato ct JOIN empleado e USING(id_empleado)
     JOIN departamento d ON d.id_departamento=ct.id_departamento JOIN cargo c ON c.id_cargo=ct.id_cargo
    WHERE ($1::int IS NULL OR ct.id_empleado=$1) ORDER BY ct.estado, e.nombre, ct.fecha_inicio DESC`, [idEmpleado || null]);

export async function crearContrato(b: any, uid: number) {
  requerir(b, ['idEmpleado', 'idDepartamento', 'idCargo', 'tipoContrato', 'salarioPactado', 'fechaInicio']);
  validarSalario(b.salarioPactado);
  if (!esFecha(b.fechaInicio) || (b.fechaFin && (!esFecha(b.fechaFin) || b.fechaFin < b.fechaInicio))) throw new HttpError(400, 'Fechas de contrato inválidas');
  return tx(async (c) => {
    const [ok] = await rows('SELECT 1 FROM cargo WHERE id_cargo=$1 AND id_departamento=$2', [b.idCargo, b.idDepartamento], c);
    if (!ok) throw new HttpError(400, 'El cargo no pertenece al departamento elegido');
    const [e] = await rows('SELECT estado FROM empleado WHERE id_empleado=$1', [b.idEmpleado], c);
    if (!e || e.estado !== 'activo') throw new HttpError(400, 'El empleado no existe o está inactivo');
    if ((await rows(`SELECT 1 FROM contrato WHERE id_empleado=$1 AND estado='vigente'`, [b.idEmpleado], c)).length)
      throw new HttpError(409, 'El empleado ya tiene un contrato vigente. Finalícelo antes de crear otro.', 'CONTRATO_VIGENTE');   // HU-06 CA-1
    const [r] = await rows(`INSERT INTO contrato(id_empleado,id_departamento,id_cargo,tipo_contrato,salario_pactado,fecha_inicio,fecha_fin) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id_contrato`,
      [b.idEmpleado, b.idDepartamento, b.idCargo, b.tipoContrato, b.salarioPactado, b.fechaInicio, b.fechaFin || null], c);
    await auditar(c, uid, 'empleado', b.idEmpleado, 'contrato', null, { salario: b.salarioPactado, tipo: b.tipoContrato });
    return r;
  });
}
export async function editarContrato(id: number, b: any, uid: number) {
  requerir(b, ['idDepartamento', 'idCargo', 'tipoContrato', 'salarioPactado']);
  validarSalario(b.salarioPactado);
  return tx(async (c) => {
    const [ant] = await rows(`SELECT * FROM contrato WHERE id_contrato=$1 AND estado='vigente' FOR UPDATE`, [id], c);
    if (!ant) throw new HttpError(404, 'Contrato vigente no encontrado');
    if (!(await rows('SELECT 1 FROM cargo WHERE id_cargo=$1 AND id_departamento=$2', [b.idCargo, b.idDepartamento], c)).length) throw new HttpError(400, 'El cargo no pertenece al departamento elegido');
    await rows('UPDATE contrato SET id_departamento=$2,id_cargo=$3,tipo_contrato=$4,salario_pactado=$5,fecha_fin=$6 WHERE id_contrato=$1',
      [id, b.idDepartamento, b.idCargo, b.tipoContrato, b.salarioPactado, b.fechaFin || null], c);
    await auditar(c, uid, 'empleado', ant.id_empleado, 'contrato', { salario: ant.salario_pactado, cargo: ant.id_cargo }, { salario: b.salarioPactado, cargo: b.idCargo });
  });
}
export async function finalizarContrato(id: number, uid: number) {
  const r = await rows(`UPDATE contrato SET estado='finalizado', fecha_fin=COALESCE(fecha_fin, CURRENT_DATE) WHERE id_contrato=$1 AND estado='vigente' RETURNING id_empleado`, [id]);
  if (!r.length) throw new HttpError(404, 'Contrato vigente no encontrado');
  await auditar(pool, uid, 'empleado', r[0].id_empleado, 'contrato-fin');
}
