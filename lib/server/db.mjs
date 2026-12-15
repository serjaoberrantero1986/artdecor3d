import pg from 'pg';
import {readFileSync} from 'node:fs';
const {Pool}=pg;
export function db(){const url=process.env.DATABASE_URL_FILE?readFileSync(process.env.DATABASE_URL_FILE,'utf8').trim():process.env.DATABASE_URL;if(!url)throw Error('DATABASE_URL não configurada.');if(!globalThis.__artdecorPool){globalThis.__artdecorPool=new Pool({connectionString:url,max:5,connectionTimeoutMillis:3500,idleTimeoutMillis:30000,statement_timeout:8000});globalThis.__artdecorPool.on('error',()=>console.error('ArtDecor: conexão de banco interrompida.'));}return globalThis.__artdecorPool;}
export async function transaction(fn){const c=await db().connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}}
