// Todos os valores em centavos inteiros. Não arredondar pagamentos recebidos.
export function canReceive(total,received,amount){
  return [total,received,amount].every(Number.isSafeInteger)&&
    total>0&&total<=999999999999&&received>=0&&received<=total&&amount>0&&amount<=total-received;
}

export function canRefund(received,amount){
  return Number.isSafeInteger(received)&&Number.isSafeInteger(amount)&&amount>0&&amount<=received;
}
// Parcelas iguais em centavos, com os centavos excedentes nas primeiras.
// Datas mensais preservam o dia quando possível e limitam ao fim do mês.
export function installmentPlan(total,count,first){
  if(!Number.isSafeInteger(total)||total<1||total>999999999999||!Number.isInteger(count)||count<1||count>24||count>total||
    typeof first!=='string'||!/^[1-9]\d{3}-\d\d-\d\d$/.test(first))return null;
  const d=new Date(first+'T00:00:00Z');
  if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==first)return null;
  const y=d.getUTCFullYear(),m=d.getUTCMonth(),day=d.getUTCDate();
  const out=Array.from({length:count},(_,i)=>{
    const last=new Date(Date.UTC(y,m+i+1,0)).getUTCDate();
    const due=new Date(Date.UTC(y,m+i,Math.min(day,last))).toISOString().slice(0,10);
    return {due,amount:Math.floor(total/count)+(i<total%count?1:0)};
  });
  return out.every(i=>/^\d{4}-\d\d-\d\d$/.test(i.due))?out:null;
}
export function allocateInstallments(plan,paid){
  return plan.map(i=>{const applied=Math.min(i.amount,Math.max(0,paid));paid-=applied;return {...i,paid:applied,remaining:i.amount-applied}});
}
