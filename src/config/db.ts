import { Pool, PoolClient, types } from 'pg';
import { config } from './config';
types.setTypeParser(1082, (v) => v);              // DATE -> 'YYYY-MM-DD' (sin desfase de zona horaria)
types.setTypeParser(1700, (v) => parseFloat(v));  // NUMERIC -> number
types.setTypeParser(20, (v) => parseInt(v, 10));  // BIGINT (count) -> number
export const pool = new Pool({ connectionString: config.databaseUrl });
export type Db = Pool | PoolClient;
export const rows = async (text: string, params: any[] = [], db: Db = pool): Promise<any[]> => (await db.query(text, params)).rows;
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {   // transacciones (fiabilidad)
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK'); throw e; }
  finally { c.release(); }
}
