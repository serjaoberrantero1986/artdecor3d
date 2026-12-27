// Núcleo puro: sem persistência, estoque, rede ou movimentação financeira.
import {installmentPlan} from './order-finance.mjs';
const cents=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999;
export function partialReturnQuote({total,received,items,selection,alreadyReturned=false}){
  if(alreadyReturned||!cents(total)||!total||!cents(received)||received>total||!Array.isArray(items)||!Array.isArray(selection)||!selection.length)return null;
  const map=new Map();let original=0,units=0;
  for(const i of items){
    if(!i||typeof i.code!=='string'||!i.code||map.has(i.code)||!Number.isSafeInteger(i.quantity)||i.quantity<=0||!cents(i.price)||!i.price||!cents(i.unitCost))return null;
    original+=i.price*i.quantity;units+=i.quantity;map.set(i.code,i);
  }
  if(original!==total||!Number.isSafeInteger(units))return null;
  let credit=0,cost=0,restoredCost=0,count=0;const seen=new Set(),lines=[];
  for(const s of selection){
    const i=map.get(s?.code);
    if(!i||seen.has(s.code)||!Number.isSafeInteger(s.quantity)||s.quantity<=0||s.quantity>i.quantity||!['resale','quarantine','loss'].includes(s.condition))return null;
    seen.add(s.code);count+=s.quantity;credit+=i.price*s.quantity;cost+=i.unitCost*s.quantity;
    if(s.condition==='resale')restoredCost+=i.unitCost*s.quantity;
    lines.push({code:s.code,quantity:s.quantity,condition:s.condition});
  }
  if(count>=units||!cents(credit)||!cents(cost)||credit>=total)return null;
  const net=total-credit;
  return {lines,credit,net,remaining:Math.max(0,net-received),refundDue:Math.max(0,received-net),cost,restoredCost};
}
export function renegotiateBalance({net,received,count,first,interest=0,discount=0}){
  if(!cents(net)||!cents(received)||received>=net||interest!==0||discount!==0)return null;
  return installmentPlan(net-received,count,first);
}
export function manualSettlementAllowed({amount,paid=0,requested,cancel=false}){
  return cents(amount)&&amount>0&&paid===0&&(cancel?requested===0:requested===amount);
}
