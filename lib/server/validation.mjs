import {products} from '../catalog.mjs';
const codes=new Set(products.map(p=>p.id));
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v,max)=>typeof v==='string'&&v.length<=max&&!v.includes('\u0000');
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const unique=a=>new Set(a.map(v=>v.id)).size===a.length;
const list=(v,max,min,check)=>Array.isArray(v)&&v.length>=min&&v.length<=max&&v.every(check)&&unique(v);
const opening=o=>obj(o)&&id(o.id)&&text(o.label,80)&&[o.x,o.y,o.width,o.height].every(v=>text(v,12));
const surface=(s,allowed)=>obj(s)&&id(s.id)&&text(s.name,60)&&allowed.has(s.code)&&[s.width,s.height,s.deduction].every(v=>text(v,12))&&Number.isFinite(s.reserve)&&s.reserve>=0&&s.reserve<=30&&['direct','perimeter'].includes(s.mode)&&typeof s.color==='string'&&/^#[0-9a-f]{6}$/i.test(s.color)&&list(s.openings,20,0,opening);
const room=(r,allowed)=>obj(r)&&id(r.id)&&text(r.name,60)&&list(r.surfaces,30,1,s=>surface(s,allowed));
export function validProject(p,allowed=codes){return obj(p)&&id(p.id)&&text(p.name,100)&&list(p.rooms,20,1,r=>room(r,allowed));}
export function cleanProject(p,allowed=codes){if(!validProject(p,allowed))throw Error('Projeto inválido.');return {id:p.id,name:p.name,rooms:p.rooms.map(r=>({id:r.id,name:r.name,surfaces:r.surfaces.map(s=>({id:s.id,name:s.name,code:s.code,width:s.width,height:s.height,deduction:s.deduction,reserve:s.reserve,mode:s.mode,color:s.color,openings:s.openings.map(o=>({id:o.id,label:o.label,x:o.x,y:o.y,width:o.width,height:o.height}))}))}))};}
export function validQuote(v,allowed=codes){return obj(v)&&Object.entries(v).every(([k,q])=>allowed.has(k)&&Number.isSafeInteger(q)&&q>=0&&q<=10000000);}
export const validRevision=v=>Number.isSafeInteger(v)&&v>=0&&v<2147483647;
export const validId=id;
