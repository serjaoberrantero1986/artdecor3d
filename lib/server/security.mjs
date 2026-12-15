import {randomBytes,createHash,scrypt as rawScrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(rawScrypt), options={N:131072,r:8,p:1,maxmem:160*1024*1024};
export const emailOf=v=>typeof v==='string'?v.trim().toLowerCase():'';
export const validEmail=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const validPassword=v=>typeof v==='string'&&v.length>=15&&Buffer.byteLength(v,'utf8')<=256;
export const digest=v=>createHash('sha256').update(v).digest('hex');
export const newToken=()=>randomBytes(32).toString('hex');
let active=0;
export class BusyError extends Error{}
async function derive(password,salt){if(active>=2)throw new BusyError('Tente novamente em instantes.');active++;try{return await scrypt(password,salt,64,options);}finally{active--;}}
export async function hashPassword(password){const salt=randomBytes(16).toString('hex');return `scrypt$${salt}$${(await derive(password,salt)).toString('hex')}`;}
export async function verifyPassword(password,stored){const m=typeof stored==='string'&&/^scrypt\$([0-9a-f]{32})\$([0-9a-f]{128})$/.exec(stored);const actual=await derive(password,m?m[1]:'0'.repeat(32));return !!m&&timingSafeEqual(actual,Buffer.from(m[2],'hex'));}
export const canManage=role=>role==='admin'||role==='staff';
export const canViewUsers=role=>role==='admin';
export function allowedOrigin(origin,expected){try{return !!origin&&origin===new URL(expected).origin;}catch{return false;}}
