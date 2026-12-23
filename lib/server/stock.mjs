import {estimate,scaled,batchYield} from '../recipe.mjs';
import {HttpError} from './http.mjs';
import {stockLock,availability,canSupply} from './order-stock.mjs';

function check(ok,message='Confira os dados da movimentação.',status=400){
  if(!ok)throw new HttpError(status,message);
}
function uuid(v){
  check(typeof v==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v));
  return v;
}
function quantity(v,product=false,zero=false){
  check(typeof v==='string'&&/^\d{1,7}([.,]\d{1,3})?$/.test(v),'Informe uma quantidade válida com até três casas decimais.');
  const q=v.replace(',','.');
  check(zero||Number(q)>0,'A quantidade precisa ser positiva.');
  check(!product||Number.isInteger(Number(q)),'Informe peças inteiras.');
  return q;
}

// Todas as origens usam a mesma trava até o commit. Leia o saldo depois da trava.
const lock=stockLock;
async function record(c,user,id,item,action,q,reason){
  const result=await c.query(`WITH line AS (
    SELECT balance,CASE WHEN $3='inventário' THEN $4::numeric-balance
      WHEN $3='mínimo' THEN 0 ELSE $4::numeric END AS delta
    FROM ad_stock WHERE id=$2
  ) INSERT INTO ad_stock_events(operation,item,action,delta,balance,minimum,reason,actor,responsible)
    SELECT $1,$2,$3,delta,balance+delta,CASE WHEN $3='mínimo' THEN $4::numeric END,$5,$6,$7
    FROM line WHERE balance+delta BETWEEN 0 AND 9999999999999.999`,
    [id,item.id,action,q,reason,user.id,user.name]);
  check(result.rowCount,'Saldo insuficiente ou limite excedido para '+item.name+'. Nenhuma alteração foi aplicada.',409);
}
export async function purchaseStock(c,user,id,cancel){
  await lock(c);
  const {rows:[p]}=await c.query('SELECT material_id id,material name,quantity,reference FROM ad_purchases WHERE id=$1',[id]);
  if(cancel&&!(await c.query("SELECT 1 FROM ad_stock_events WHERE operation=$1 AND action='compra'",[id])).rowCount)return;
  await record(c,user,id,p,cancel?'estorno':'compra',cancel?'-'+p.quantity:p.quantity,p.reference||'Compra '+id.slice(0,8));
}
export async function deliver(c,user,id,items){
  await lock(c);
  for(const line of items){
    const {rows:[p]}=await c.query('SELECT id,name FROM ad_products WHERE code=$1',[line.code]);
    check(p,'Produto não encontrado.',409);
    await record(c,user,id,p,'pedido','-'+quantity(String(line.quantity),true),'Pedido #'+id.slice(0,8));
  }
}
// Devolução integral de peças aptas, conferidas fisicamente. Usa o mesmo ID do pedido
// e uma ação distinta da saída; a PK do evento impede repetição.
export async function returnOrderStock(c,user,id,items,reason){
  await lock(c);
  for(const line of items){
    const {rows:[p]}=await c.query('SELECT id,name FROM ad_products WHERE code=$1',[line.code]);
    check(p,'Produto não encontrado.',409);
    const qty=quantity(String(line.quantity),true);
    const delivered=await c.query("SELECT 1 FROM ad_stock_events WHERE operation=$1 AND item=$2 AND action='pedido' AND delta=-$3::numeric",[id,p.id,qty]);
    check(delivered.rowCount,'Baixa original não comprovada. Confira o histórico.',409);
    await record(c,user,id,p,'estorno',qty,'Devolução pedido #'+id.slice(0,8)+' · '+reason);
  }
}
export async function registerStock(c,user,data,job=null){
  const id=uuid(data.id),action=data.action;
  check(['inventário','mínimo','produção','ficha'].includes(action));
  const recipe=action==='ficha';
  const reason=recipe?'Ficha técnica':data.reason;
  check(typeof reason==='string'&&reason.trim()&&reason.length<=200&&!reason.includes('\0'),'Informe uma justificativa ou identificação do lote.');
  await lock(c);
  check(!(await c.query('SELECT 1 FROM ad_stock_events WHERE operation=$1',[id])).rowCount,'Movimentação já registrada.',409);
  const {rows:[item]}=await c.query('SELECT * FROM ad_stock WHERE id=$1',[uuid(data.item)]);
  check(item,'Item inexistente.');
  check(item.revision===data.revision,'Saldo alterado. Atualize os dados e confira a quantidade.',409);
  const production=action==='produção';
  // Lotes diretos novos informam total bruto e perdas; chamadas legadas continuam aceitas.
  const direct=production&&!job&&Object.hasOwn(data,'lost');
  const yieldInfo=direct?batchYield(data.quantity,data.lost):null;
  if(direct)check(yieldInfo,'Informe total fabricado positivo e perdas inteiras até o total.');
  const lossReason=direct&&yieldInfo.lost?data.lossReason:'';
  if(direct)check(typeof lossReason==='string'&&(!yieldInfo.lost||lossReason.trim())&&lossReason.length<=200&&!lossReason.includes('\0'),'Informe o motivo das perdas.');
  const q=quantity(direct?String(yieldInfo.good):data.quantity,item.kind==='produto',!!job||direct||(!production&&!recipe));
  if(production||recipe){
    const {rows:[current]}=await c.query('SELECT * FROM ad_recipes WHERE product=$1 AND ($2::int IS NULL OR version=$2) ORDER BY version DESC LIMIT 1',[item.id,job?(job.version??0):null]);
    const version=current?.version??0;
    check((data.version??0)===version,'A ficha foi alterada. Atualize e confira o consumo.',409);
    const extra=data.extra??0;
    check(Number.isSafeInteger(extra)&&extra>=0&&extra<=999999999,'Confira os custos adicionais.');
    const lines=[];
    check(item.kind==='produto'&&(item.active||job),'Escolha um produto ativo.');
    check(Array.isArray(data.inputs)&&data.inputs.length>0&&data.inputs.length<=40,'Informe os insumos consumidos no lote.');
    const seen=new Set();
    for(const input of data.inputs){
      const key=uuid(input?.item);
      check(!seen.has(key),'Insumo repetido no lote.');
      seen.add(key);
      const {rows:[m]}=await c.query("SELECT id,name FROM ad_directory WHERE id=$1 AND kind='insumos' AND active FOR SHARE",[key]);
      check(m,'Escolha um insumo ativo.');
      const qty=quantity(input.quantity);
      const {rows:[material]}=await c.query('SELECT unit,cost FROM ad_stock WHERE id=$1',[key]);
      const cost=material.cost===null?null:Number(material.cost);
      if(Object.hasOwn(input,'cost'))check(input.cost===cost,'Preço de insumo alterado. Atualize os dados.',409);
      lines.push({item:key,name:m.name,quantity:qty,unit:material.unit,cost});
      if(production)await record(c,user,id,m,'consumo','-'+qty,reason.trim());
    }
    if(recipe){
      await c.query(`INSERT INTO ad_recipes(product,version,pieces,inputs,extra,actor,responsible)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[item.id,version+1,Number(q),JSON.stringify(lines),extra,user.id,user.name]);
      return id;
    }
    const expected=current?.inputs.map(line=>({...line,quantity:scaled(line.quantity,job?.planned??yieldInfo?.gross??Number(q),current.pieces)}));
    const cost=estimate(lines,extra,Number(q)||1);
    if(cost&&!Number(q))cost.unit=null;
    const report={lines,extra,pieces:Number(q),cost,expected,
      ...(job?{planned:job.planned,lost:job.lost,lossReason:job.lossReason}:yieldInfo?{lost:yieldInfo.lost,lossReason:lossReason.trim()}:{})};
    await c.query('INSERT INTO ad_batch_costs(operation,product,version,report) VALUES($1,$2,$3,$4)',
      [id,item.id,version||null,report]);

  }
  await record(c,user,id,item,action,q,reason.trim());
  return id;
}

export async function posStock(c,user,id,lines,cancel=false){
  await lock(c);
  if(!cancel)check(canSupply(lines,await availability(c,lines.map(l=>l.code))),'Saldo livre insuficiente. Existem pedidos comprometidos ou estoque insuficiente.',409);
  for(const line of lines){
    const qty=quantity(String(line.quantity),true);
    await record(c,user,id,line,cancel?'cancelamento PDV':'venda PDV',cancel?qty:'-'+qty,'PDV #'+id.slice(0,8));
  }
}
