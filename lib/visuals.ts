import { products } from './catalog.mjs';
export type Product = (typeof products)[number] & {price?:number|null;media?:Media[];material?:string;application?:string;category?:string;featured?:boolean};
export type Media = { src:string; label:string; alt:string; illustrative:boolean };
export function mediaFor(p:Product):Media[] {
 if(p.media?.length)return p.media;
 const base=`/images/premium/${p.id.toLowerCase()}`;
 return [
  {src:`${base}/catalogo.webp`,label:'Catálogo',alt:`Recriação digital de ${p.name}`,illustrative:true},
  {src:`${base}/ambiente.webp`,label:'Em ambiente',alt:`Simulação de ${p.name} em ambiente interno`,illustrative:true},
  {src:`${base}/detalhe.webp`,label:'Textura',alt:`Detalhe ilustrativo do relevo de ${p.name}`,illustrative:true},
  ...[1,2,3].map(i=>({src:`${base}/real-${i}.webp`,label:`Foto real ${i}`,alt:`Fotografia real de ${p.name}, ângulo ${i}`,illustrative:false}))
 ];
}
export const dimensions=(p:Product)=>`${p.width.toLocaleString('pt-BR')} × ${p.height.toLocaleString('pt-BR')} cm`;
export const category=(p:Product)=>p.category||(p.type==='area'?'Placas de parede':'Molduras de teto');
export function scene(p:Product){
 const list=mediaFor(p);
 return list.find(m=>m.label==='Em ambiente')??list[0];
}
