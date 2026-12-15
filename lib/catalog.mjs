export const products = [
 {id:'PD01',name:'Placa Diamante',type:'area',width:38,height:38,image:'/images/pd01.webp',description:'Relevo geométrico facetado para paredes de destaque.'},
 {id:'PR01',name:'Placa Ripado',type:'area',width:39,height:39,image:'/images/pr01.webp',description:'Linhas verticais e textura para ambientes contemporâneos.'},
 {id:'MM01',name:'Moldura Moderna',type:'linear',width:49.5,height:16.5,image:'/images/mm01.webp',description:'Faixa lisa e friso superior para acabamento de teto.'},
 {id:'ME01',name:'Moldura Escadinha',type:'linear',width:49.5,height:8,image:'/images/me01.webp',description:'Perfil em três degraus para acabamento de teto.'}
];
export function calculate(product, width, height, deduction, reserve) {
 const values=[width,height,deduction,reserve];
 if (!values.every(Number.isFinite)||width<=0||height<=0||deduction<0||reserve<0||reserve>30) throw new Error('Confira as medidas e a reserva (0 a 30%).');
 const gross=product.type==='area'?width*height:width;
 if (deduction>=gross) throw new Error('O desconto deve ser menor que a medida total.');
 const net=gross-deduction;
 const coverage=product.type==='area'?product.width*product.height/10000:product.width/100;
 const ceil=(x)=>Math.ceil(x-Number.EPSILON*Math.max(1,x)*4);
 return {net,coverage,base:ceil(net/coverage),quantity:ceil(net*(1+reserve/100)/coverage)};
}
