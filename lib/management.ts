export const modules={
  painel:'Visão geral',pdv:'PDV',financeiro:'Financeiro',clientes:'Clientes',fornecedores:'Fornecedores',
  insumos:'Insumos',compras:'Compras',estoque:'Estoque',producao:'Produção',relatorios:'Relatórios'
};
export const units=['kg','g','L','mL','m','m²','un','saco','caixa','pacote'];
export type Entry={
  id:string;kind:string;name:string;email:string;phone:string;city:string;
  category:string;unit:string;notes:string;active:boolean;revision:number;web?:boolean
};
export type Purchase={
  id:string;supplier_id:string;material_id:string;supplier:string;material:string;
  unit:string;bought:string;quantity:string;unit_cents:number;total_cents:string;
  reference:string;cancelled:boolean
};
export type Summary={customers:number;suppliers:number;materials:number;products:number;
  overdue:number;production:number;warnings:number;low:number;pending:number;orders:number;month:string;count:number};
export type Records={entries:Entry[];purchases:Purchase[];summary?:Summary};
export function today(){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
}
export function amount(value:string,decimals:number){
  const parts=value.replace(',','.').split('.');
  if(!/^\d{1,7}([.,]\d{1,3})?$/.test(value)||(parts[1]?.length??0)>decimals)return 0;
  return Number(parts[0]+(parts[1]??'').padEnd(decimals,'0'));
}
export function lineTotal(quantity:string,price:string){
  const q=amount(quantity,3),p=amount(price,2);
  return Number((BigInt(q)*BigInt(p)+500n)/1000n);
}
