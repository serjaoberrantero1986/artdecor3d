export const costs = {
  material:'Matéria-prima', labor:'Mão de obra', energy:'Água e energia',
  packaging:'Embalagem', overhead:'Outros custos e rateios'
};
export const fees = {tax:'Impostos', payment:'Taxa de pagamento', commission:'Comissão'};

function parse(value, label, integer=false){
  const pattern=integer ? /^\d{1,8}$/ : /^\d{1,8}([,.]\d{1,2})?$/;
  if(typeof value!=='string'||!pattern.test(value))throw Error('Confira o campo '+label+'.');
  const [whole,fraction='']=value.split(/[,.]/);
  return integer?BigInt(whole):BigInt(whole+fraction.padEnd(2,'0'));
}
const ceil=(n,d)=>(n+d-1n)/d;
const scale=10000n;
// Mesmo limite de preço nos três modos: oito algarismos inteiros e dois centavos.
export const MAX_PRICE_CENTS=9999999999;
const maxPrice=BigInt(MAX_PRICE_CENTS);
export function calculatePrice(input){
  const recipe=input.mode==='recipe';
  const batch=recipe||input.mode==='batch';
  if(!batch&&input.mode!=='unit')throw Error('Escolha o modo de cálculo.');
  const good=batch?parse(input.produced,'Peças produzidas',true)-(recipe?0n:parse(input.lost,'Perdas',true)):1n;
  if(good<=0n)throw Error('O lote precisa ter pelo menos uma peça aproveitável.');
  const sum=labels=>Object.entries(labels).reduce((n,[key,label])=>n+parse(input[key],label),0n);
  const precision=recipe?1000n:1n;
  if(recipe&&(typeof input.millis!=='string'||!/^\d{1,19}$/.test(input.millis)))throw Error('Atualize a ficha técnica.');
  const total=recipe?BigInt(input.millis):batch?sum(costs):parse(input.unit,'Custo unitário');
  if(!total)throw Error('Informe um custo de produção positivo.');
  if(total>BigInt(Number.MAX_SAFE_INTEGER)*precision)throw Error('Custo total acima do limite de cálculo.');
  const base=total+good*precision*parse(input.fixed,'Despesa por peça');
  const rates=sum(fees), target=parse(input.margin,'Margem desejada');
  if(rates+target>=scale)throw Error('A soma das taxas e da margem deve ser menor que 100%.');
  // Preserva o custo fracionário do lote até arredondar o preço final.
  const minimum=ceil(base*scale,good*precision*(scale-rates));
  const suggested=ceil(base*scale,good*precision*(scale-rates-target));
  const price=input.price===''?suggested:parse(input.price,'Preço de venda');
  if(!price)throw Error('O preço de venda precisa ser positivo.');
  if([minimum,suggested,price].some(n=>n>maxPrice))throw Error('Preço acima do limite. Confira os custos e a margem.');
  const profit=price*good*precision*(scale-rates)-base*scale;
  return {good:Number(good),total:Number(total)/Number(precision),cost:Number(total)/Number(good*precision),
    minimum:Number(minimum),suggested:Number(suggested),price:Number(price),
    profit:Number(profit)/Number(good*precision*scale),margin:Number(profit)*100/Number(price*good*precision*scale),
    discount:Number((price>minimum?(price-minimum)*scale/price:0n))/100};
}

export function simulateDiscount(result,discount){
  const rate=parse(discount,'Desconto');
  if(rate>=scale)throw Error('O desconto deve ser menor que 100%.');
  const price=Number((BigInt(result.price)*(scale-rate)+5000n)/scale);
  return {price,loss:price<result.minimum};
}
