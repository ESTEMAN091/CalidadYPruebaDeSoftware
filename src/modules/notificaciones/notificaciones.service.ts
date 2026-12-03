import { Db, rows } from '../../config/db';
export const notificar = (db: Db, idUsuario: number, mensaje: string) =>
  rows('INSERT INTO notificacion(id_usuario,mensaje) VALUES($1,$2)', [idUsuario, mensaje], db);
export const listar = (idUsuario: number) =>
  rows('SELECT id_notificacion, mensaje, leida, creada FROM notificacion WHERE id_usuario=$1 ORDER BY creada DESC LIMIT 30', [idUsuario]);
export const leer = (idUsuario: number, id: number) =>
  rows('UPDATE notificacion SET leida=true WHERE id_notificacion=$1 AND id_usuario=$2', [id, idUsuario]);
export const leerTodas = (idUsuario: number) => rows('UPDATE notificacion SET leida=true WHERE id_usuario=$1', [idUsuario]);
