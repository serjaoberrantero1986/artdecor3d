import {products} from './catalog.mjs';
export const MAX_DIM=30;
export const parseMeasure=(v)=>typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v.trim().replace(',','.')):NaN;
const ceil=n=>Math.ceil(n-1e-10);
const round=n=>Math.round(n*1e9)/1e9;
const rectArea=r=>r.w*r.h;
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
function measure(v,label,zero=false,max=MAX_DIM){const n=parseMeasure(v);if(!Number.isFinite(n)||n<(zero?0:.001)||n>max)throw Error(`${label}: informe uma medida ${zero?'entre 0':'positiva, até'} ${max} m.`);return n;}
export function calculateSurface(s,catalog=products){
 const p=s.model??catalog.find(p=>p.id===s.code);if(!p)throw Error('Modelo inválido.');
 const reserve=parseMeasure(s.reserve);if(!Number.isFinite(reserve)||reserve<0||reserve>30)throw Error('Reserva deve estar entre 0 e 30%.');
 const w=measure(s.width,p.type==='area'?'Largura':'Comprimento');
 const h=p.type==='area'||s.mode==='perimeter'?measure(s.height,p.type==='area'?'Altura':'Largura do cômodo'):1;
 const coverage=p.type==='area'?p.width*p.height/10000:p.width/100;
 if(p.type==='linear'){
  if(s.mode==='perimeter'&&(w+h)/coverage>10000)throw Error('Divida o perímetro em trechos menores.');
  const gross=s.mode==='perimeter'?2*(w+h):w;
  const deduction=measure(s.deduction??'0','Desconto',true,120);
  if(deduction>=gross)throw Error('O desconto deve ser menor que o comprimento total.');
  const net=round(gross-deduction), base=ceil(net/coverage);
  // With no known deduction positions, perimeter segment counts are deliberately conservative.
  const grid=s.mode==='perimeter'?2*(ceil(w/coverage)+ceil(h/coverage)):base;
  const quantity=Math.max(ceil(net*(1+reserve/100)/coverage),ceil(grid*(1+reserve/100)));
  return {type:'linear',w,h,gross,net,coverage,base,grid,quantity,reserve,openings:[],cols:ceil(net/coverage),rows:1,cut:0};
 }
 const raw=s.openings??[];if(!Array.isArray(raw)||raw.length>20)throw Error('Máximo de 20 aberturas por parede.');
 const openings=raw.map((o,i)=>({id:o.id,label:o.label||`Abertura ${i+1}`,x:measure(o.x,`Abertura ${i+1}: posição X`,true),y:measure(o.y,`Abertura ${i+1}: posição Y`,true),w:measure(o.width,`Abertura ${i+1}: largura`),h:measure(o.height,`Abertura ${i+1}: altura`)}));
 for(let i=0;i<openings.length;i++){const o=openings[i];if(o.x+o.w>w+1e-9||o.y+o.h>h+1e-9)throw Error(`Abertura ${i+1} ultrapassa a parede.`);for(let j=0;j<i;j++)if(overlap(o,openings[j])>1e-9)throw Error('As aberturas não podem se sobrepor.');}
 const gross=w*h,net=round(gross-openings.reduce((sum,o)=>sum+rectArea(o),0));if(net<=1e-9)throw Error('A área revestida deve ser maior que zero.');
 const tw=p.width/100,th=p.height/100,cols=ceil(w/tw),rows=ceil(h/th);if(cols*rows>100000)throw Error("Área muito grande para este modelo. Divida em superfícies menores.");let grid=0,cut=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const cell={x:c*tw,y:r*th,w:Math.min(tw,w-c*tw),h:Math.min(th,h-r*th)};const a=rectArea(cell),covered=openings.reduce((sum,o)=>sum+overlap(cell,o),0);if(a-covered<=1e-9)continue;grid++;if(a<coverage-1e-9||covered>1e-9)cut++;}
 const base=ceil(net/coverage),quantity=Math.max(ceil(net*(1+reserve/100)/coverage),ceil(grid*(1+reserve/100)));
 return {type:'area',w,h,gross:round(gross),net,coverage,base,grid,quantity,reserve,openings,cols,rows,cut};
}
export function summarizeProject(project,catalog=products){
 const totals={};let valid=true,total=0;const rooms=project.rooms.map(room=>({...room,surfaces:room.surfaces.map(surface=>{try{const result=calculateSurface(surface,catalog);totals[surface.code]=(totals[surface.code]||0)+result.quantity;total+=result.quantity;return {surface,result,error:null};}catch(e){valid=false;return {surface,result:null,error:e.message};}})}));
 if(!rooms.length||rooms.some(r=>!r.surfaces.length))valid=false;
 return {rooms,totals,total,valid};
}
