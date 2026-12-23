export type Address={street:string;number:string;extra:string;district:string;city:string;state:string;zip:string};
export type Customer={name:string;phone:string;addresses:Address[]};
export type Line={code:string;name:string;price:number|null;quantity:number;image:string;availability?:'ready'|'order'|'unspecified';enough?:boolean};
export type Cart={items:Line[];revision:number;total:number|null;canCheckout?:boolean};
export type Order={id:string;customer:{name:string;email:string;phone:string;address?:Address};delivery:'pickup'|'delivery';items:Line[];total:number;status:string;returned?:boolean;created_at:string};
export const labels:Record<string,string>={pending:'Aguardando confirmação',confirmed:'Confirmado',preparing:'Em preparação',ready:'Pronto',completed:'Concluído',cancelled:'Cancelado'};
export const transitions:Record<string,string[]>={pending:['confirmed','cancelled'],confirmed:['preparing','cancelled'],preparing:['ready','cancelled'],ready:['completed','cancelled'],completed:[],cancelled:[]};
export const money=(cents:number|null|undefined)=>cents==null?'Sob consulta':(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const addressText=(a:Address)=>[a.street,a.number,a.extra,a.district,a.city,a.state,a.zip].filter(Boolean).join(', ');

export const availabilityLabel=(mode?:string)=>mode==='ready'?'Pronta entrega':mode==='order'?'Sob encomenda':'Disponibilidade a confirmar';
