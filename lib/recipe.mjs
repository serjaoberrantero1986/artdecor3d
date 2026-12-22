// Quantidades em milésimos. Custos em centavos. Arredondamento só no resultado.
function ratio(n,d){return (n+d/2n)/d}
export function scaled(value,pieces,base,decimals=3){
  if(!/^\d{1,7}$/.test(String(pieces))||!Number(pieces)||!/^\d{1,7}$/.test(String(base))||!Number(base)||![0,3].includes(decimals))return '';
  const pattern=decimals===0?/^\d{1,10}$/:/^\d{1,7}([.,]\d{1,3})?$/;
  if(!pattern.test(String(value)))return '';
  const [whole,fraction='']=String(value).replace(',','.').split('.');
  const raw=BigInt(whole+fraction.padEnd(decimals,'0'));
  const result=ratio(raw*BigInt(pieces),BigInt(base));
  const digits=result.toString().padStart(decimals+1,'0');
  if(!decimals)return digits;
  const fraction=digits.slice(-decimals).replace(/0+$/,'');
  return digits.slice(0,-decimals)+(fraction?','+fraction:'');
}
export function lotMillis(lines,extra,pieces){
  if(!/^\d{1,7}$/.test(String(pieces))||!Number(pieces)||!Number.isSafeInteger(extra)||extra<0||!lines.length)return null;
  let total=BigInt(extra)*1000n;
  for(const line of lines){
    if(!Number.isSafeInteger(line.cost)||line.cost<0||!/^\d{1,7}([.,]\d{1,3})?$/.test(line.quantity))return null;
    const [whole,frac='']=line.quantity.replace(',','.').split('.');
    const q=BigInt(whole+frac.padEnd(3,'0'));
    if(!q)return null;
    total+=q*BigInt(line.cost);
  }
  if(total>BigInt(Number.MAX_SAFE_INTEGER)*1000n)return null;
  return total.toString();
}
export function estimate(lines,extra,pieces){
  const raw=lotMillis(lines,extra,pieces);
  if(raw===null)return null;
  const total=BigInt(raw);
  return {total:Number(ratio(total,1000n)),unit:Number(ratio(total,1000n*BigInt(pieces)))};
}

// Quantidades inteiras, sem arredondar perdas. O modo legado informa apenas peças boas.
export function batchYield(total,lost='0'){
  if(typeof total!=='string'||typeof lost!=='string'||!/^\d{1,7}$/.test(total)||!/^\d{1,7}$/.test(lost))return null;
  const gross=Number(total),loss=Number(lost);
  if(gross===0||loss>gross)return null;
  return {gross,lost:loss,good:gross-loss};
}
