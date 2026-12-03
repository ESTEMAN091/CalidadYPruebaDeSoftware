import nodemailer from 'nodemailer';
import { config } from '../config/config';
export async function enviarCorreo(to: string, asunto: string, texto: string) {
  if (!config.smtp.host) { console.log(`\n[CORREO SIMULADO] Para: ${to}\nAsunto: ${asunto}\n${texto}\n`); return; }
  const t = nodemailer.createTransport({ host: config.smtp.host, port: config.smtp.port, auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined });
  await t.sendMail({ from: config.smtp.from, to, subject: asunto, text: texto });
}
