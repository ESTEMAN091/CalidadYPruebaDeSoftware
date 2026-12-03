import { rows } from '../../config/db';
import { HttpError, requerir } from '../../utils/http';
import { auditar } from '../auditoria';
import { pool } from '../../config/db';
import { notificar } from '../notificaciones/notificaciones.service';

export async function registrar(b: any, uid: number) {   // HU-12
  requerir(b, ['idEmpleado', 'periodo', 'puntaje']);
  const p = Number(b.puntaje);
  if (!Number.isFinite(p) || p < 0 || p > 5) throw new HttpError(400, 'El puntaje debe estar entre 0,0 y 5,0', 'PUNTAJE');   // CA-1
  const [c] = await rows(`SELECT ct.id_contrato, e.id_usuario FROM contrato ct JOIN empleado e USING(id_empleado)
                          WHERE ct.id_empleado=$1 AND ct.estado='vigente' AND e.estado='activo'`, [b.idEmpleado]);
  if (!c) throw new HttpError(409, 'El empleado no está activo o no tiene contrato vigente');
  const [ex] = await rows('SELECT id_evaluacion FROM evaluacion_desempeno WHERE id_contrato=$1 AND periodo=$2', [c.id_contrato, b.periodo]);
  if (ex && !b.actualizar) throw new HttpError(409, 'Ya existe una evaluación en este periodo. ¿Desea actualizarla?', 'EXISTE');   // CA-2
  if (ex) await rows('UPDATE evaluacion_desempeno SET puntaje=$2, observaciones=$3, fecha=CURRENT_DATE WHERE id_evaluacion=$1', [ex.id_evaluacion, p, b.observaciones || null]);
  else await rows('INSERT INTO evaluacion_desempeno(id_contrato,periodo,puntaje,observaciones) VALUES($1,$2,$3,$4)', [c.id_contrato, b.periodo, p, b.observaciones || null]);
  await auditar(pool, uid, 'empleado', b.idEmpleado, 'evaluacion', null, { periodo: b.periodo, puntaje: p });
  await notificar(pool, c.id_usuario, `Se registró su evaluación de desempeño del periodo ${b.periodo}.`);
  return { mensaje: ex ? 'Evaluación actualizada' : 'Evaluación registrada' };
}
export const listar = (idEmpleado?: number) => rows(
  `SELECT ev.id_evaluacion, ev.periodo, ev.fecha, ev.puntaje, ev.observaciones, e.nombre empleado, e.id_empleado
     FROM evaluacion_desempeno ev JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado
    WHERE ($1::int IS NULL OR e.id_empleado=$1) ORDER BY ev.fecha DESC`, [idEmpleado || null]);
