import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
export interface Reporte { titulo: string; columnas: { key: string; label: string }[]; filas: any[]; }
const fmt = (v: any) => (v instanceof Date ? v.toISOString().slice(0, 10) : v === null || v === undefined ? '' : typeof v === 'number' ? v.toLocaleString('es-CO') : String(v));

export async function aExcel(r: Reporte): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(r.titulo.slice(0, 30));
  ws.columns = r.columnas.map((c) => ({ header: c.label, key: c.key, width: 20 }));
  ws.getRow(1).font = { bold: true }; r.filas.forEach((f) => ws.addRow(f));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
export function aPdf(r: Reporte): PDFKit.PDFDocument {
  const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
  doc.fontSize(16).text(r.titulo, { align: 'center' }).moveDown();
  const w = (doc.page.width - 80) / r.columnas.length; let y = doc.y;
  const fila = (vals: string[], bold: boolean) => {
    if (y > doc.page.height - 60) { doc.addPage(); y = 40; }
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    vals.forEach((v, i) => doc.text(v, 40 + i * w, y, { width: w - 6, height: 12, ellipsis: true }));
    y += 16;
  };
  fila(r.columnas.map((c) => c.label), true);
  r.filas.forEach((f) => fila(r.columnas.map((c) => fmt(f[c.key])), false));
  return doc;
}
