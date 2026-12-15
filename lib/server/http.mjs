import {cookies} from 'next/headers';
import {db} from './db.mjs';
import {allowedOrigin,digest,BusyError} from './security.mjs';
const cookieName='artdecor_session';
export class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
export const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'}});
export function protectOrigin(req){const expected=process.env.APP_ORIGIN;if(!expected||!allowedOrigin(req.headers.get('origin'),expected))throw new HttpError(403,'Origem não autorizada. Abra o endereço configurado no APP_ORIGIN.');}
export async function body(req,limit=1024*1024){protectOrigin(req);if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new HttpError(415,'Formato inválido.');const length=Number(req.headers.get('content-length')||0);if(length>limit)throw new HttpError(413,'Dados muito grandes.');const reader=req.body?.getReader();if(!reader)throw new HttpError(400,'Dados ausentes.');let count=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>limit){await reader.cancel();throw new HttpError(413,'Dados muito grandes.');}chunks.push(value);}}finally{reader.releaseLock();}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new HttpError(400,'JSON inválido.');}}
export async function session(){const value=(await cookies()).get(cookieName)?.value;if(!value||!/^[a-f0-9]{64}$/.test(value))return null;const {rows}=await db().query('SELECT u.id,u.email,u.name,u.role FROM ad_sessions s JOIN ad_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[digest(value)]);return rows[0]??null;}
export async function requireUser(){const u=await session();if(!u)throw new HttpError(401,'Entre na sua conta.');return u;}
function cookieOptions(){return {httpOnly:true,sameSite:'lax',secure:process.env.APP_ORIGIN?.startsWith('https://')??true,path:'/'};}
export async function setSession(token){(await cookies()).set(cookieName,token,{...cookieOptions(),maxAge:12*3600});}
export async function revokeCurrentSession(){const token=(await cookies()).get(cookieName)?.value;if(token&&/^[a-f0-9]{64}$/.test(token))await db().query('DELETE FROM ad_sessions WHERE token_hash=$1',[digest(token)]);}
export async function clearSession(){await revokeCurrentSession();(await cookies()).set(cookieName,'',{...cookieOptions(),maxAge:0});}
export async function handle(fn){try{return await fn();}catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);if(e instanceof BusyError)return json({error:e.message},429);console.error('ArtDecor API: operação indisponível',e?.code??e?.name);return json({error:'Serviço indisponível. Confira o PostgreSQL e a migração.'},503);}}
