import PDFDocument from 'pdfkit';
import { rows, tx } from '../../config/db';
import { config } from '../../config/config';
import { HttpError } from '../../utils/http';
import { auditar } from '../auditoria';

const r0 = (n: number) => Math.round(n);
const fspTasa = (salario: number) => {            // Fondo de Solidaridad Pensional: aplica a salarios > 4 SMMLV
  const x = salario / config.smmlv;
  if (x <= 4) return 0; if (x >= 20) return 0.02; if (x >= 19) return 0.018; if (x >= 18) return 0.016; if (x >= 17) return 0.014; if (x >= 16) return 0.012; return 0.01;
};
export function calcular(salario: number) {      // HU-07 CA-1: bruto, descuentos de ley (salud 4 %, pensión 4 %, FSP) y neto
  const salud = r0(salario * 0.04), pension = r0(salario * 0.04), fsp = r0(salario * fspTasa(salario));
  const descuentos = salud + pension + fsp;
  return { salarioBruto: salario, descuentos, salarioNeto: salario - descuentos, detalle: { salud, pension, fondoSolidaridad: fsp } };
}

export async function liquidar(periodo: string, idEmpleado: number | null, confirmar: boolean, uid: number) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo || '')) throw new HttpError(400, 'Periodo inválido. Use el formato AAAA-MM', 'PERIODO');
  const emps = await rows(
    `SELECT e.id_empleado, e.nombre, e.documento, ct.id_contrato, ct.salario_pactado
       FROM empleado e LEFT JOIN contrato ct ON ct.id_empleado=e.id_empleado AND ct.estado='vigente'
      WHERE e.estado='activo' AND ($1::int IS NULL OR e.id_empleado=$1) ORDER BY e.nombre`, [idEmpleado]);
  const liquidados: any[] = [], excluidos: any[] = [], yaLiquidados: any[] = [];
  for (const e of emps) {
    if (!e.id_contrato) { excluidos.push({ empleado: e.nombre, motivo: 'No tiene contrato vigente' }); continue; }       // HU-07 CA-2
    if (!(Number(e.salario_pactado) > 0)) { excluidos.push({ empleado: e.nombre, motivo: 'Salario del contrato incompleto' }); continue; }
    const [ya] = await rows('SELECT 1 FROM nomina WHERE id_contrato=$1 AND periodo=$2', [e.id_contrato, periodo]);
    if (ya) { yaLiquidados.push({ empleado: e.nombre, motivo: `El periodo ${periodo} ya fue liquidado` }); continue; }   // HU-07 CA-3
    liquidados.push({ idContrato: e.id_contrato, empleado: e.nombre, documento: e.documento, ...calcular(Number(e.salario_pactado)) });
  }
  if (confirmar && liquidados.length) {
    await tx(async (c) => {
      for (const l of liquidados) {
        await rows(`INSERT INTO nomina(id_contrato,periodo,salario_bruto,descuentos,salario_neto,detalle) VALUES($1,$2,$3,$4,$5,$6)`,
          [l.idContrato, periodo, l.salarioBruto, l.descuentos, l.salarioNeto, JSON.stringify(l.detalle)], c);
      }
      await auditar(c, uid, 'nomina', null, 'liquidar', null, { periodo, empleados: liquidados.length });
    });
  }
  return { periodo, confirmado: confirmar && liquidados.length > 0, liquidados, excluidos, yaLiquidados };
}

export const listar = (periodo?: string) => rows(
  `SELECT n.id_nomina, n.periodo, e.nombre empleado, e.documento, n.salario_bruto, n.descuentos, n.salario_neto, n.detalle
     FROM nomina n JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado
    WHERE ($1::text IS NULL OR n.periodo=$1) ORDER BY n.periodo DESC, e.nombre`, [periodo || null]);

export const misComprobantes = (idEmpleado: number) => rows(   // HU-08 CA-1
  `SELECT n.id_nomina, n.periodo, n.salario_bruto, n.descuentos, n.salario_neto, n.detalle
     FROM nomina n JOIN contrato c USING(id_contrato) WHERE c.id_empleado=$1 ORDER BY n.periodo DESC`, [idEmpleado]);

export async function comprobantePdf(idNomina: number, user: { idEmpleado: number | null; permisos: string[] }) {
  const [n] = await rows(
    `SELECT n.*, e.id_empleado, e.nombre, e.documento, d.nombre departamento, ca.nombre cargo
       FROM nomina n JOIN contrato c USING(id_contrato) JOIN empleado e ON e.id_empleado=c.id_empleado
       JOIN departamento d ON d.id_departamento=c.id_departamento JOIN cargo ca ON ca.id_cargo=c.id_cargo WHERE n.id_nomina=$1`, [idNomina]);
  if (!n) throw new HttpError(404, 'Comprobante no encontrado');
  if (!user.permisos.includes('nomina') && n.id_empleado !== user.idEmpleado) throw new HttpError(403, 'No puede ver comprobantes de otro empleado');
  const money = (v: number) => '$ ' + Number(v).toLocaleString('es-CO');
  const doc = new PDFDocument({ margin: 50 });
  doc.fontSize(18).text('Comprobante de pago de nómina', { align: 'center' }).moveDown();
  doc.fontSize(11).text(`Periodo: ${n.periodo}`).text(`Empleado: ${n.nombre}`).text(`Documento: ${n.documento}`)
     .text(`Departamento: ${n.departamento}  ·  Cargo: ${n.cargo}`).moveDown();
  doc.text(`Salario bruto: ${money(n.salario_bruto)}`);
  const d = n.detalle || {};
  doc.text(`  Descuento salud (4 %): ${money(d.salud || 0)}`).text(`  Descuento pensión (4 %): ${money(d.pension || 0)}`);
  if (d.fondoSolidaridad) doc.text(`  Fondo de solidaridad pensional: ${money(d.fondoSolidaridad)}`);
  doc.text(`Total descuentos: ${money(n.descuentos)}`).moveDown();
  doc.fontSize(14).text(`Salario neto: ${money(n.salario_neto)}`);
  return { doc, nombre: `comprobante-${n.periodo}-${n.documento}.pdf` };
}
