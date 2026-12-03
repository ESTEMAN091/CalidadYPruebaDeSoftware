import { Db, rows } from '../config/db';
export const auditar = (db: Db, idUsuario: number | null, entidad: string, idEntidad: number | null, accion: string, antes: any = null, despues: any = null) =>
  rows('INSERT INTO auditoria(id_usuario,entidad,id_entidad,accion,antes,despues) VALUES($1,$2,$3,$4,$5,$6)',
    [idUsuario, entidad, idEntidad, accion, antes ? JSON.stringify(antes) : null, despues ? JSON.stringify(despues) : null], db);
