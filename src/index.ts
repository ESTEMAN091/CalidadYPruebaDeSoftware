import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { config } from './config/config';
import { pool } from './config/db';
import { errorHandler } from './middleware/auth';
import auth from './modules/auth/auth.routes';
import roles from './modules/roles/roles.routes';
import empleados from './modules/empleados/empleados.routes';
import { estructura, contratos } from './modules/estructura/estructura.routes';
import nomina from './modules/nomina/nomina.routes';
import solicitudes from './modules/solicitudes/solicitudes.routes';
import desempeno from './modules/desempeno/desempeno.routes';
import { reportes, historial } from './modules/reportes/reportes.routes';
import notificaciones from './modules/notificaciones/notificaciones.routes';

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.frontendUrl, exposedHeaders: ['X-New-Token', 'Content-Disposition'] }));
app.use(express.json({ limit: '9mb' }));

app.get('/api/salud', async (_q, res) => { await pool.query('SELECT 1'); res.json({ ok: true }); });
app.use('/api/auth', auth);
app.use('/api/roles', roles);
app.use('/api/empleados', empleados);
app.use('/api/estructura', estructura);
app.use('/api/contratos', contratos);
app.use('/api/nomina', nomina);
app.use('/api/solicitudes', solicitudes);
app.use('/api/desempeno', desempeno);
app.use('/api/reportes', reportes);
app.use('/api/historial', historial);
app.use('/api/notificaciones', notificaciones);
app.use('/api', (_q, res) => res.status(404).json({ message: 'Ruta no encontrada' }));

// Producción: sirve el frontend compilado (ng build) desde el mismo puerto
const dist = path.resolve(__dirname, '../../frontend/dist/sgrh/browser');
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get('*', (_q, res) => res.sendFile(path.join(dist, 'index.html'))); }

app.use(errorHandler);
app.listen(config.port, () => console.log(`SGRH backend en http://localhost:${config.port}`));
