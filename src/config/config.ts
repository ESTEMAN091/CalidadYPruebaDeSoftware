import 'dotenv/config';
export const config = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/sgrh',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-cambiar',
  jwtExpira: '15m',                       // sesión de 15 min; se renueva con cada petición (inactividad, RNF06)
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4200',
  smmlv: Number(process.env.SMMLV || 1750905),
  smtp: { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
          user: process.env.SMTP_USER, pass: process.env.SMTP_PASS, from: process.env.SMTP_FROM || 'SGRH <no-reply@sgrh.local>' },
};
export const MODULOS = ['roles','personal','estructura','nomina','solicitudes','desempeno','reportes','autoservicio'];
