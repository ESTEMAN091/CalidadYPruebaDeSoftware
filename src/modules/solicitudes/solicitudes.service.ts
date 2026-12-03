import { rows, tx } from '../../config/db';
import { HttpError, requerir, esFecha, hoy, diasInclusive } from '../../utils/http';
import { auditar } from '../auditoria';
import { notificar } from '../notificaciones/notificaciones.service';

export async function saldo(idEmpleado: number) {
  const [e] = await rows('SELECT saldo_vacaciones FROM empleado WHERE id_empleado=$1', [idEmpleado]);
  return { saldo: e?.saldo_vacaciones ?? 0 };
}

export async function solicitar(idEmpleado: number | null, b: any) {   // HU-09
  if (!idEmpleado) throw new HttpError(403, 'El usuario no tiene ficha de empleado');
  requerir(b, ['tipo', 'fechaInicio', 'fechaFin']);
  if (!['vacaciones', 'permiso'].includes(b.tipo)) throw new HttpError(400, 'Tipo de solicitud inválido');
  if (!esFecha(b.fechaInicio) || !esFecha(b.fechaFin)) throw new HttpError(400, 'Fechas inválidas');
  if (b.fechaInicio < hoy()) throw new HttpError(400, 'La fecha de inicio no puede estar en el pasado', 'FECHA_PASADA');   // CA-2
  if (b.fechaFin < b.fechaInicio) throw new HttpError(400, 'La fecha de fin no puede ser anterior a la fecha de inicio', 'RANGO');
  const [c] = await rows(`SELECT ct.id_contrato, e.saldo_vacaciones FROM contrato ct JOIN empleado e ON e.id_empleado=ct.id_empleado
                          WHERE ct.id_empleado=$1 AND ct.estado='vigente' AND e.estado='activo'`, [idEmpleado]);
  if (!c) throw new HttpError(409, 'No tiene un contrato vigente');
  const dias = diasInclusive(b.fechaInicio, b.fechaFin);
  if (b.tipo === 'vacaciones' && dias > c.saldo_vacaciones)                                                                   // CA-1
    throw new HttpError(409, `Saldo insuficiente de vacaciones. Saldo disponible: ${c.saldo_vacaciones} días`, 'SALDO');
  return tx(async (cx) => {
    const [cruce] = await rows(`SELECT 1 FROM vacacion_permiso WHERE id_contrato=$1 AND estado IN ('pendiente','aprobada') AND fecha_inicio<=$3 AND fecha_fin>=$2`,
      [c.id_contrato, b.fechaInicio, b.fechaFin], cx);
    if (cruce) throw new HttpError(409, 'Ya existe otra solicitud que se traslapa con esas fechas', 'TRASLAPE');            // CA-4
    const [s] = await rows(`INSERT INTO vacacion_permiso(id_contrato,tipo,fecha_inicio,fecha_fin,dias,motivo) VALUES($1,$2,$3,$4,$5,$6) RETURNING id_solicitud`,
      [c.id_contrato, b.tipo, b.fechaInicio, b.fechaFin, dias, b.motivo || null], cx);                                      // CA-3: queda pendiente
    const [emp] = await rows('SELECT nombre FROM empleado WHERE id_empleado=$1', [idEmpleado], cx);
    for (const a of await rows(`SELECT u.id_usuario FROM usuario u JOIN rol r ON r.id_rol=u.id_rol WHERE u.activo AND r.permisos ? 'solicitudes'`, [], cx))
      await notificar(cx, a.id_usuario, `${emp.nombre} envió una solicitud de ${b.tipo} (${dias} día/s).`);
    return { idSolicitud: s.id_solicitud, dias, estado: 'pendiente', mensaje: 'Solicitud enviada correctamente' };
  });
}

const SEL = `SELECT v.id_solicitud, v.tipo, v.fecha_inicio, v.fecha_fin, v.dias, v.estado, v.motivo, v.motivo_rechazo, v.fecha_solicitud, e.nombre empleado, e.saldo_vacaciones
  FROM vacacion_permiso v JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado`;
export const mias = (idEmpleado: number) => rows(`${SEL} WHERE e.id_empleado=$1 ORDER BY v.fecha_solicitud DESC`, [idEmpleado]);
export const listar = (estado?: string) => rows(`${SEL} WHERE ($1::text IS NULL OR v.estado=$1) ORDER BY (v.estado='pendiente') DESC, v.fecha_solicitud DESC`, [estado || null]);

export async function decidir(idSolicitud: number, b: any, uid: number) {   // HU-10
  if (!['aprobada', 'rechazada'].includes(b.decision)) throw new HttpError(400, 'Decisión inválida');
  if (b.decision === 'rechazada' && !String(b.motivo || '').trim()) throw new HttpError(400, 'Debe escribir el motivo del rechazo', 'MOTIVO');   // CA-2
  return tx(async (c) => {
    const [s] = await rows(`SELECT v.*, e.id_empleado, e.saldo_vacaciones, e.id_usuario FROM vacacion_permiso v JOIN contrato ct USING(id_contrato)
        JOIN empleado e ON e.id_empleado=ct.id_empleado WHERE v.id_solicitud=$1 FOR UPDATE OF v, e`, [idSolicitud], c);
    if (!s) throw new HttpError(404, 'Solicitud no encontrada');
    if (s.estado !== 'pendiente') throw new HttpError(409, 'La solicitud ya fue resuelta y no se puede decidir de nuevo', 'YA_RESUELTA');   // CA-4
    if (b.decision === 'aprobada' && s.tipo === 'vacaciones') {
      if (s.saldo_vacaciones < s.dias) throw new HttpError(409, 'El empleado ya no tiene saldo suficiente', 'SALDO');
      await rows('UPDATE empleado SET saldo_vacaciones=saldo_vacaciones-$2 WHERE id_empleado=$1', [s.id_empleado, s.dias], c);              // CA-1
    }
    await rows(`UPDATE vacacion_permiso SET estado=$2, motivo_rechazo=$3, fecha_decision=now(), id_decisor=$4 WHERE id_solicitud=$1`,
      [idSolicitud, b.decision, b.decision === 'rechazada' ? b.motivo.trim() : null, uid], c);
    await notificar(c, s.id_usuario, b.decision === 'aprobada'
      ? `Su solicitud de ${s.tipo} (${s.fecha_inicio} a ${s.fecha_fin}) fue aprobada.`
      : `Su solicitud de ${s.tipo} (${s.fecha_inicio} a ${s.fecha_fin}) fue rechazada. Motivo: ${b.motivo.trim()}`);                          // CA-3
    await auditar(c, uid, 'solicitud', idSolicitud, b.decision);
    return { mensaje: `Solicitud ${b.decision}` };
  });
}
