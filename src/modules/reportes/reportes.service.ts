import { rows } from '../../config/db';
import { HttpError, esFecha } from '../../utils/http';
import { Reporte } from './exportar';

const F = (q: any) => [q.desde && esFecha(q.desde) ? q.desde : null, q.hasta && esFecha(q.hasta) ? q.hasta : null, q.idDepartamento ? Number(q.idDepartamento) : null];

export async function generar(tipo: string, q: any): Promise<Reporte> {   // HU-13 CA-1
  const p = F(q);
  if (tipo === 'nomina') return { titulo: 'Reporte de nómina', filas: await rows(
    `SELECT n.periodo, e.nombre empleado, e.documento, d.nombre departamento, n.salario_bruto, n.descuentos, n.salario_neto
       FROM nomina n JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado JOIN departamento d ON d.id_departamento=c.id_departamento
      WHERE to_date(n.periodo||'-01','YYYY-MM-DD') BETWEEN COALESCE(date_trunc('month',$1::date),'1900-01-01') AND COALESCE($2::date,'2999-12-31')
        AND ($3::int IS NULL OR c.id_departamento=$3) ORDER BY n.periodo, e.nombre`, p),
    columnas: [['periodo', 'Periodo'], ['empleado', 'Empleado'], ['documento', 'Documento'], ['departamento', 'Departamento'], ['salario_bruto', 'Bruto'], ['descuentos', 'Descuentos'], ['salario_neto', 'Neto']].map(([key, label]) => ({ key, label })) };
  if (tipo === 'vacaciones') return { titulo: 'Reporte de vacaciones y permisos', filas: await rows(
    `SELECT e.nombre empleado, d.nombre departamento, v.tipo, v.fecha_inicio, v.fecha_fin, v.dias, v.estado
       FROM vacacion_permiso v JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado JOIN departamento d ON d.id_departamento=c.id_departamento
      WHERE v.fecha_inicio BETWEEN COALESCE($1::date,'1900-01-01') AND COALESCE($2::date,'2999-12-31') AND ($3::int IS NULL OR c.id_departamento=$3)
      ORDER BY v.fecha_inicio`, p),
    columnas: [['empleado', 'Empleado'], ['departamento', 'Departamento'], ['tipo', 'Tipo'], ['fecha_inicio', 'Inicio'], ['fecha_fin', 'Fin'], ['dias', 'Días'], ['estado', 'Estado']].map(([key, label]) => ({ key, label })) };
  if (tipo === 'desempeno') return { titulo: 'Reporte de desempeño', filas: await rows(
    `SELECT e.nombre empleado, d.nombre departamento, ev.periodo, ev.fecha, ev.puntaje, ev.observaciones
       FROM evaluacion_desempeno ev JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado JOIN departamento d ON d.id_departamento=c.id_departamento
      WHERE ev.fecha BETWEEN COALESCE($1::date,'1900-01-01') AND COALESCE($2::date,'2999-12-31') AND ($3::int IS NULL OR c.id_departamento=$3)
      ORDER BY ev.fecha`, p),
    columnas: [['empleado', 'Empleado'], ['departamento', 'Departamento'], ['periodo', 'Periodo'], ['fecha', 'Fecha'], ['puntaje', 'Puntaje'], ['observaciones', 'Observaciones']].map(([key, label]) => ({ key, label })) };
  throw new HttpError(400, 'Tipo de reporte inválido');
}

export async function resumen() {   // panel de inicio del administrador
  const [r] = await rows(`SELECT
    (SELECT count(*) FROM empleado WHERE estado='activo') empleados_activos,
    (SELECT count(*) FROM vacacion_permiso WHERE estado='pendiente') solicitudes_pendientes,
    (SELECT COALESCE(sum(salario_neto),0) FROM nomina WHERE periodo=(SELECT max(periodo) FROM nomina)) neto_ultima_nomina,
    (SELECT max(periodo) FROM nomina) ultimo_periodo,
    (SELECT round(avg(puntaje),1) FROM evaluacion_desempeno) promedio_desempeno`);
  return r;
}

export async function historial(tipo: string, idEmpleado: number, q: any) {   // CU-13
  const [d, h] = [q.desde && esFecha(q.desde) ? q.desde : null, q.hasta && esFecha(q.hasta) ? q.hasta : null];
  if (tipo === 'nomina') return rows(`SELECT n.id_nomina, n.periodo, n.salario_bruto, n.descuentos, n.salario_neto FROM nomina n JOIN contrato c USING(id_contrato)
      WHERE c.id_empleado=$1 AND to_date(n.periodo||'-01','YYYY-MM-DD') BETWEEN COALESCE(date_trunc('month',$2::date),'1900-01-01') AND COALESCE($3::date,'2999-12-31') ORDER BY n.periodo DESC`, [idEmpleado, d, h]);
  if (tipo === 'vacaciones') return rows(`SELECT v.tipo, v.fecha_inicio, v.fecha_fin, v.dias, v.estado, v.motivo_rechazo FROM vacacion_permiso v JOIN contrato c USING(id_contrato)
      WHERE c.id_empleado=$1 AND v.fecha_inicio BETWEEN COALESCE($2::date,'1900-01-01') AND COALESCE($3::date,'2999-12-31') ORDER BY v.fecha_inicio DESC`, [idEmpleado, d, h]);
  if (tipo === 'desempeno') return rows(`SELECT ev.periodo, ev.fecha, ev.puntaje, ev.observaciones FROM evaluacion_desempeno ev JOIN contrato c USING(id_contrato)
      WHERE c.id_empleado=$1 AND ev.fecha BETWEEN COALESCE($2::date,'1900-01-01') AND COALESCE($3::date,'2999-12-31') ORDER BY ev.fecha DESC`, [idEmpleado, d, h]);
  throw new HttpError(400, 'Tipo de historial inválido');
}
