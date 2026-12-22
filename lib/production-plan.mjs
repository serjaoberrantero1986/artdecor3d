import {scaled} from './recipe.mjs';

// Previsão, não reserva. Usa a ficha fixada em cada ordem e agrega em milésimos inteiros.
function millis(value){
  const s=String(value).replace(',','.');
  if(!/^\d{1,13}(\.\d{1,3})?$/.test(s))return null;
  const [whole,frac='']=s.split('.');
  return BigInt(whole+frac.padEnd(3,'0'));
}
function display(n){
  const s=n.toString().padStart(4,'0'),f=s.slice(-3).replace(/0+$/,'');
  return s.slice(0,-3)+(f?','+f:'');
}
export function materialPlan(jobs,recipes,items){
  const byId=new Map(items.map(i=>[i.id,i]));
  const totals=new Map();
  let pending=0;
  for(const job of jobs){
    if(!['planned','started','drying'].includes(job.stage))continue;
    const recipe=recipes.find(r=>r.product===job.product&&r.version===job.version);
    if(!recipe||!Array.isArray(recipe.inputs)||!recipe.inputs.length){pending++;continue;}
    let incomplete=false;
    for(const line of recipe.inputs){
      const item=byId.get(line.item);
      const q=millis(scaled(line.quantity,job.planned,recipe.pieces));
      const balance=item?millis(item.balance):null;
      if(!item||q===null||q<=0n||balance===null){incomplete=true;continue;}
      if(!item.active||!item.tracked)incomplete=true;
      totals.set(item.id,(totals.get(item.id)??0n)+q);
    }
    if(incomplete)pending++;
  }
  const rows=[...totals].map(([id,q])=>{
    const item=byId.get(id),balance=millis(item.balance);
    return {id,name:item.name,unit:item.unit,active:!!item.active,tracked:!!item.tracked,required:display(q),
      balance:display(balance),shortage:display(q>balance?q-balance:0n)};
  }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  return {rows,pending};
}
