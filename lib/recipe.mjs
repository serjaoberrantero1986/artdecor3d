// Quantidades em milésimos. Custos em centavos. Arredondamento só no resultado.
function ratio(n,d){return (n+d/2n)/d}
export function scaled(value,pieces,base,decimals=3){
  if(!/^\d{1,7}$/.test(String(pieces))||!Number(pieces)||!base)return '';
  const [whole,fraction='']=String(value).replace(',','.').split('.');
  const raw=BigInt(whole+fraction.padEnd(decimals,'0'));
  const result=ratio(raw*BigInt(pieces),BigInt(base));
  return String(Number(result)/10**decimals).replace('.',',');
}
export function lotMillis(lines,extra,pieces){
  if(!/^\d{1,7}$/.test(String(pieces))||!Number(pieces)||!Number.isSafeInteger(extra)||extra<0||!lines.length)return null;
  let total=BigInt(extra)*1000n;
  for(const line of lines){
    if(line.cost==null||!/^\d{1,7}([.,]\d{1,3})?$/.test(line.quantity))return null;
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
