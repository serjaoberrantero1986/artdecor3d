import {financeLock,postSale} from './finance.mjs';
import {createHash} from 'node:crypto';
import {HttpError} from './http.mjs';
import {profitability} from './profit.mjs';
import {posStock} from './stock.mjs';
import {availability,stockLock} from './order-stock.mjs';
import {saleTotals,channels,payments} from '../pos.mjs';

function check(ok,message,status=400){
  if(!ok)throw new HttpError(status,message);
}
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const customers=`SELECT id,name,phone FROM ad_directory WHERE kind='clientes' AND active
  UNION ALL SELECT owner_id,profile->>'name',profile->>'phone' FROM ad_customers`;
const columns='id,created_at,responsible,channel,payment,customer,items,rate,subtotal::float8,total::float8,received::float8,cancelled_at,cancelled_name,reason';
async function catalog(c){
  const margins=new Map((await profitability(c)).map(p=>[p.id,p]));
  const {rows}=await c.query(`SELECT s.id,s.code,s.name,s.balance::float8 AS balance,p.price_cents::float8 AS price,
    (SELECT (result->>'minimum')::float8 FROM ad_pricing WHERE product_id=s.id ORDER BY version DESC LIMIT 1) AS saved,
    EXISTS(SELECT 1 FROM ad_recipes WHERE product=s.id) AS recipe
    FROM ad_stock s JOIN ad_products p ON p.id=s.id WHERE s.active ORDER BY s.name,s.code`);
  const balances=await availability(c,rows.map(p=>p.code));
  return rows.map(({saved,recipe,...p})=>({...p,physical:p.balance,balance:balances.get(p.code)?.available??0,reserved:balances.get(p.code)?.reserved??0,minimum:recipe?margins.get(p.id)?.result?.minimum??null:saved}));
}
export async function posData(c,page){
  check(Number.isInteger(page)&&page>=0&&page<1000000,'Página inválida.');
  const {rows}=await c.query('SELECT '+columns+' FROM ad_pos_sales ORDER BY created_at DESC,id LIMIT 21 OFFSET $1',[page*20]);
  const {rows:orders}=await c.query(`SELECT o.id,o.status,o.total_cents::float8 total,a.order_id IS NOT NULL linked,EXISTS(SELECT 1 FROM ad_order_returns r WHERE r.order_id=o.id) returned,
    coalesce((SELECT sum(amount) FROM ad_order_receipts WHERE order_id=o.id),0)::float8 received
    FROM ad_orders o LEFT JOIN ad_order_accounts a ON a.order_id=o.id ORDER BY o.created_at DESC,o.id LIMIT 20`);
  return {sales:rows.slice(0,20),more:rows.length>20,products:await catalog(c),customers:(await c.query(customers+' ORDER BY name')).rows,orders};
}

export async function posChange(c,user,data){
  const {id,channel,payment,rate,items,received}=data;
  check(uuid(id),'Identificador inválido.');
  if(data.action==='cancel'){
    check(typeof data.reason==='string'&&data.reason.trim()&&data.reason.length<=200&&!data.reason.includes('\0'),'Informe o motivo do cancelamento.');
    const {rows:[sale]}=await c.query(`UPDATE ad_pos_sales SET cancelled_at=clock_timestamp(),cancelled_by=$2,
      cancelled_name=$3,reason=$4 WHERE id=$1 AND cancelled_at IS NULL RETURNING `+columns,[id,user.id,user.name,data.reason.trim()]);
    check(sale,'Venda inexistente ou já cancelada.',409);
    await posStock(c,user,id,sale.items,true);
    await financeLock(c);
    await postSale(c,user,sale);
    return sale;
  }
  check(process.env.ALLOW_CHECKOUT==='true','Novas vendas ainda bloqueadas.',403);
  check(!Object.hasOwn(data,'order')&&!Object.hasOwn(data,'orderId'),'Pedido da loja deve ser recebido pelo financeiro, sem relançamento no PDV.');
  check(data.action==='sell'&&typeof channel==='string'&&Object.hasOwn(channels,channel)&&
    typeof payment==='string'&&Object.hasOwn(payments,payment),'Confira a origem e o pagamento.');
  check(Number.isInteger(rate)&&rate>=0&&rate<10000,'Desconto inválido.');
  check(Array.isArray(items)&&items.length&&items.length<=80&&items.every(i=>uuid(i?.id)&&
    Number.isInteger(i.quantity)&&i.quantity>0&&i.quantity<=9999999)&&new Set(items.map(i=>i.id)).size===items.length,'Confira os produtos e quantidades.');
  const hash=createHash('sha256').update(JSON.stringify(data)).digest('hex');
  await stockLock(c);
  await c.query('SELECT id FROM ad_products WHERE id=ANY($1::uuid[]) ORDER BY id FOR SHARE',[items.map(i=>i.id)]);
  const prior=await c.query('SELECT '+columns+',request_hash=$2 AND actor=$3 AS same FROM ad_pos_sales WHERE id=$1',[id,hash,user.id]);
  if(prior.rowCount){
    check(prior.rows[0].same,'Esta venda já foi registrada. Confira o histórico.',409);
    return prior.rows[0];
  }
  let customer=null;
  if(data.customer){
    check(uuid(data.customer),'Cliente inválido.');
    customer=(await c.query('SELECT id,name FROM ('+customers+') x WHERE id=$1',[data.customer])).rows[0];
    check(customer,'Cliente indisponível. Atualize os dados.',409);
  }
  const products=new Map((await catalog(c)).map(i=>[i.id,i]));
  const {total,subtotal,amounts}=saleTotals(items,rate);
  const lines=items.map((i,index)=>{
    const p=products.get(i.id);
    check(p&&p.price>0&&p.price===i.price&&p.minimum===i.minimum,'Produto, preço ou custo alterado. Atualize e revise a venda.',409);
    const amount=amounts[index];
    check(amount>=i.quantity,'O desconto deixaria uma peça abaixo de um centavo.');
    check(p.minimum==null||amount>=p.minimum*i.quantity||data.acceptLoss===true,'Confirme o alerta de prejuízo antes de finalizar.');
    return {id:p.id,name:p.name,code:p.code,price:p.price,minimum:p.minimum,amount,quantity:i.quantity};
  });
  check(Number.isSafeInteger(subtotal)&&subtotal<=999999999999&&data.total===total,'Confira o total da venda.');
  check(Number.isSafeInteger(received)&&received>=total&&received<=999999999999&&(payment==='dinheiro'||received===total),'Confira o valor recebido.');
  const {rows:[sale]}=await c.query(`INSERT INTO ad_pos_sales
    (id,actor,responsible,channel,payment,customer,items,rate,subtotal,total,received,request_hash)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING `+columns,
    [id,user.id,user.name,channel,payment,customer,JSON.stringify(lines),rate,subtotal,total,received,hash]);
  await posStock(c,user,id,lines);
  await financeLock(c);
  await postSale(c,user,sale);
  return sale;
}
