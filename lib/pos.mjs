export const channels={loja:'Presencial',whatsapp:'WhatsApp'};
export const payments={dinheiro:'Dinheiro',pix:'Pix',debito:'Cartão de débito',credito:'Cartão de crédito'};

// Valores monetários em centavos e desconto em centésimos de ponto percentual.
export function parseAmount(text){
  if(typeof text!=='string'||!/^\d{1,10}([.,]\d{1,2})?$/.test(text))return -1;
  const [whole,frac='']=text.replace(',','.').split('.');
  return Number(whole+frac.padEnd(2,'0'));
}
// O desconto incide sobre a venda inteira. Distribuir a diferença entre
// totais acumulados mantém os centavos das linhas iguais ao total do cupom.
export function saleTotals(items,rate){
  let subtotal=0n,previous=0n;
  const percent=Number.isInteger(rate)&&rate>=0&&rate<10000?BigInt(rate):0n;
  const amounts=items.map(i=>{
    if(!Number.isSafeInteger(i.price)||!Number.isSafeInteger(i.quantity)||i.price<=0||i.quantity<=0)return 0;
    subtotal+=BigInt(i.price)*BigInt(i.quantity);
    const net=subtotal-(subtotal*percent+5000n)/10000n;
    const line=net-previous;
    previous=net;
    return Number(line);
  });
  return {subtotal:Number(subtotal),total:Number(previous),amounts};
}
