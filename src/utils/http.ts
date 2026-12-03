import { RequestHandler } from 'express';
import crypto from 'crypto';
export class HttpError extends Error { constructor(public status: number, message: string, public code?: string) { super(message); } }
export const ah = (fn: RequestHandler): RequestHandler => (req, res, next) => { Promise.resolve(fn(req, res, next)).catch(next); };
export const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const esFecha = (s: any) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
export const diasInclusive = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
export const vacio = (v: any) => v === undefined || v === null || String(v).trim() === '';
export function requerir(body: any, campos: string[]) {
  const f = campos.filter((c) => vacio(body?.[c]));
  if (f.length) throw new HttpError(400, `Campos obligatorios faltantes: ${f.join(', ')}`, 'CAMPOS');
}
export function id(v: any): number { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Identificador inválido'); return n; }
export function validarSalario(v: any): number {
  const n = Number(v);
  if (typeof v === 'boolean' || !Number.isFinite(n) || n <= 0) throw new HttpError(400, 'El salario debe ser un número mayor que cero', 'SALARIO');
  return n;
}
export const passwordValida = (p: string) => typeof p === 'string' && /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(p);
export function generarPassword(): string {
  let p = ''; while (!passwordValida(p)) p = crypto.randomBytes(9).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 10);
  return p;
}
