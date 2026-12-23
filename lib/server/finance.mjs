import {HttpError} from './http.mjs';
import {parseAmount,payments} from '../pos.mjs';
import {profitability} from './profit.mjs';
import {canReceive} from '../order-finance.mjs';

function check(ok,message,status=400){if(!ok)throw new HttpError(status,message)}
function value(s,max=120){
  check(typeof s==='string'&&s.trim()&&s.length<=max&&!s.includes('\0'),'Confira os campos informados.');
  return s.trim();
}
function date(s){
  check(typeof s==='string'&&/^[1-9]\d{3}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&
    new Date(s).toISOString().slice(0,10)===s,'Confira o vencimento.');
  return s;
}
export async function financeLock(c){await c.query('SELECT pg_advisory_xact_lock(38012)')}

async function saleCost(c,sale){
  const refs=new Map((await profitability(c)).map(p=>[p.id,p]));
  const {rows}=await c.query(`SELECT DISTINCT ON(product_id) product_id,inputs,result FROM ad_pricing
    WHERE product_id=ANY($1::uuid[]) ORDER BY product_id,version DESC`,[sale.items.map(i=>i.id)]);
  let cost=0;
  for(const line of sale.items){
    const price=rows.find(r=>r.product_id===line.id),ref=refs.get(line.id);
    const unit=ref?.cost??(ref?.issue==='Sem ficha técnica'?price?.result.cost:null);
    if(!price||unit==null)return null;
    const rates=['payment','tax','commission'].map(k=>parseAmount(price.inputs[k]));
    const fixed=parseAmount(price.inputs.fixed);
    if(!Number.isFinite(unit)||unit<0||fixed<0||rates.some(r=>r<0)||rates.reduce((a,b)=>a+b,0)>=10000)return null;
    cost+=(unit+fixed)*line.quantity+rates.reduce((a,b)=>a+b,0)*line.amount/10000;
  }
  return Number.isSafeInteger(Math.round(cost))?Math.round(cost):null;
}

export async function postSale(c,user,sale){
  if(sale.cancelled_at){
    await c.query(`INSERT INTO ad_finance(source,sale,description,category,amount,cost,created_by,responsible)
      SELECT 'refund',sale,'Reembolso '||description,'Reembolsos',-amount,cost,$2,$3 FROM ad_finance
      WHERE source='sale' AND sale=$1`,[sale.id,user.id,user.name]);
  }else{
    const cost=await saleCost(c,sale);
    await c.query(`INSERT INTO ad_finance(source,sale,description,category,amount,cost,created_by,responsible,
      paid_at,method,paid_by,paid_name) VALUES('sale',$1,$2,'Vendas',$3,$4,$5,$6,clock_timestamp(),$7,$5,$6)`,
      [sale.id,'PDV #'+sale.id.slice(0,8),sale.total,cost,user.id,user.name,sale.payment]);
  }
}
export async function postPurchase(c,user,id,cancel){
  await financeLock(c);
  if(!cancel){
    await c.query(`INSERT INTO ad_finance(source,purchase,description,category,amount,created_by,responsible)
      SELECT 'purchase',id,supplier||' · '||material||' · '||coalesce(nullif(reference,''),left(id::text,8)),
      'Compras',-total_cents,$2,$3 FROM ad_purchases WHERE id=$1`,[id,user.id,user.name]);
    return;
  }
  await c.query(`UPDATE ad_finance SET voided_at=clock_timestamp(),voided_by=$2
    WHERE purchase=$1 AND source='purchase' AND paid_at IS NULL`,[id,user.id]);
  await c.query(`INSERT INTO ad_finance(source,purchase,description,category,amount,created_by,responsible)
    SELECT 'credit',purchase,'Devolução · '||description,'Devoluções',-amount,$2,$3
    FROM ad_finance WHERE purchase=$1 AND source='purchase' AND paid_at IS NOT NULL`,[id,user.id,user.name]);
}
// Pedido concluído gera uma única conta a receber, não uma venda adicional no PDV.
export async function postOrder(c,user,id,order){
  await financeLock(c);
  const {rows}=await c.query('SELECT id,code FROM ad_products WHERE code=ANY($1)',[order.items.map(i=>i.code)]);
  const ids=new Map(rows.map(p=>[p.code,p.id]));
  const lines=order.items.map(i=>({...i,id:ids.get(i.code),amount:i.price*i.quantity}));
  check(lines.every(i=>i.id&&Number.isSafeInteger(i.amount)&&i.amount>0)&&
    lines.reduce((n,i)=>n+i.amount,0)===Number(order.total_cents),'Confira o total histórico do pedido.',409);
  const cost=await saleCost(c,{items:lines});
  await c.query(`INSERT INTO ad_order_accounts(order_id,total,cost,actor,responsible)
    VALUES($1,$2,$3,$4,$5)`,[id,order.total_cents,cost,user.id,user.name]);
}
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
async function receiveOrder(c,user,d,amount){
  check(process.env.ALLOW_CHECKOUT==='true','Recebimentos de pedidos ainda bloqueados.',403);
  check(uuid(d.order)&&amount>0&&Object.hasOwn(payments,d.method),'Confira pedido, valor e forma de pagamento.');
  const reference=d.reference==null||d.reference===''?'':value(d.reference,120);
  const {rows:[prior]}=await c.query('SELECT order_id,amount,method,reference,actor FROM ad_order_receipts WHERE id=$1',[d.id]);
  if(prior){
    check(prior.order_id===d.order&&Number(prior.amount)===amount&&prior.method===d.method&&prior.reference===reference&&prior.actor===user.id,
      'Identificador já utilizado. Confira o extrato.',409);
    return;
  }
  const {rows:[account]}=await c.query(`SELECT a.total,coalesce((SELECT sum(amount) FROM ad_order_receipts WHERE order_id=a.order_id),0) AS received
    FROM ad_order_accounts a JOIN ad_orders o ON o.id=a.order_id WHERE a.order_id=$1 AND o.status='completed'`,[d.order]);
  check(account&&canReceive(Number(account.total),Number(account.received),amount),'Conta inexistente, quitada ou valor acima do saldo.',409);
  await c.query(`INSERT INTO ad_order_receipts(id,order_id,amount,method,reference,actor,responsible)
    VALUES($1,$2,$3,$4,$5,$6,$7)`,[d.id,d.order,amount,d.method,reference,user.id,user.name]);
  await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[user.id,'finance.order_receive',{id:d.id,order:d.order,amount,method:d.method}]);
}
async function drawer(c){
  return (await c.query(`SELECT id,opener,opened_at,opening::float8,
    (opening+coalesce((SELECT sum(amount) FROM ad_finance WHERE paid_at>=opened_at AND method='dinheiro'),0)
      +coalesce((SELECT sum(amount) FROM ad_order_receipts WHERE received_at>=opened_at AND method='dinheiro'),0))::float8 expected
    FROM ad_drawers WHERE closed_at IS NULL`)).rows[0]??null;
}

export async function financeAction(c,user,d){
  const {id,action}=d;
  check(typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id),'Identificador inválido.');
  await financeLock(c);
  const amount=parseAmount(d.amount);
  const args=[id,user.id,user.name];
  if(action==='order_receive'){
    await receiveOrder(c,user,d,amount);
    return {id};
  }else if(action==='order_due'){
    check(process.env.ALLOW_CHECKOUT==='true','Gestão financeira de pedidos ainda bloqueada.',403);
    const updated=await c.query(`UPDATE ad_order_accounts SET due=$2 WHERE order_id=$1 AND total>(SELECT coalesce(sum(amount),0) FROM ad_order_receipts WHERE order_id=$1)`,[id,date(d.due)]);
    check(updated.rowCount,'Conta inexistente ou quitada.',409);
  }else if(action==='open'||action==='close'){
    check(amount>=0,'Informe o valor em dinheiro.');
    const current=await drawer(c);
    if(action==='open'){
      check(!current,'Já existe um caixa aberto.',409);
      await c.query('INSERT INTO ad_drawers(id,opened_by,opener,opening) VALUES($1,$2,$3,$4)',[...args,amount]);
    }else{
      check(current?.id===id&&current.expected===d.expected,'O caixa mudou. Atualize e confira o saldo.',409);
      const note=amount===current.expected?'':value(d.note,200);
      await c.query(`UPDATE ad_drawers SET closed_by=$2,closer=$3,closed_at=clock_timestamp(),
        counted=$4,expected=$5,note=$6 WHERE id=$1`,[...args,amount,current.expected,note]);
    }
  }else if(action==='create'){
    check(['in','out'].includes(d.direction)&&amount>0,'Informe um valor positivo.');
    await c.query(`INSERT INTO ad_finance(id,created_by,responsible,source,description,category,amount,due)
      VALUES($1,$2,$3,'manual',$4,$5,$6,$7)`,[...args,value(d.description),value(d.category,50),d.direction==='out'?-amount:amount,date(d.due)]);
  }else{
    const {rows:[entry]}=await c.query('SELECT * FROM ad_finance WHERE id=$1 AND paid_at IS NULL AND voided_at IS NULL FOR UPDATE',[id]);
    check(entry,'Conta já alterada. Atualize os dados.',409);
    if(action==='settle'){
      check(typeof d.method==='string'&&Object.hasOwn(payments,d.method),'Selecione o pagamento.');
      await c.query('UPDATE ad_finance SET paid_by=$2,paid_name=$3,paid_at=clock_timestamp(),method=$4 WHERE id=$1',[...args,d.method]);
    }else if(action==='due'){
      await c.query('UPDATE ad_finance SET due=$2 WHERE id=$1',[id,date(d.due)]);
    }else{
      check(action==='void'&&entry.source==='manual','Só é possível cancelar uma conta manual pendente.');
      await c.query('UPDATE ad_finance SET voided_at=clock_timestamp(),voided_by=$2 WHERE id=$1',[id,user.id]);
    }
  }
  await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[user.id,'finance.'+action,{id}]);
  return {id};
}

export async function financeData(c,month){
  date(month+'-01');
  const {rows:months}=await c.query(`WITH periods AS (
    SELECT generate_series($1::date-interval '5 months',$1::date,interval '1 month')::date AS start
  ), flow AS (
    SELECT amount,source,date_trunc('month',paid_at AT TIME ZONE 'America/Sao_Paulo')::date AS m
    FROM ad_finance WHERE paid_at IS NOT NULL
    UNION ALL SELECT amount,'order_receipt',date_trunc('month',received_at AT TIME ZONE 'America/Sao_Paulo')::date FROM ad_order_receipts
  ), flows AS (
    SELECT m,sum(greatest(amount,0)) AS income,sum(greatest(-amount,0)) AS outgoing,
      sum(amount) FILTER(WHERE source='manual' AND amount>0) AS other,
      sum(-amount) FILTER(WHERE source='manual' AND amount<0) AS expenses
    FROM flow GROUP BY m
  ), per_sale AS (
    SELECT date_trunc('month',created_at AT TIME ZONE 'America/Sao_Paulo')::date AS m,
      sale,sum(amount) AS amount,sum(CASE WHEN amount>0 THEN cost ELSE -cost END) AS cost
    FROM ad_finance WHERE source IN ('sale','refund') GROUP BY 1,sale
    UNION ALL SELECT date_trunc('month',created_at AT TIME ZONE 'America/Sao_Paulo')::date,order_id,total,cost FROM ad_order_accounts
  ), sales AS (
    SELECT m,sum(amount) AS revenue,sum(cost) AS costs,
      count(*) FILTER(WHERE cost IS NULL AND amount<>0) AS missing
    FROM per_sale GROUP BY m
  ) SELECT to_char(start,'YYYY-MM') AS month,coalesce(income,0)::float8 income,coalesce(outgoing,0)::float8 outgoing,
    coalesce(revenue,0)::float8 revenue,coalesce(costs,0)::float8 costs,coalesce(missing,0)::int missing,
    coalesce(other,0)::float8 other,coalesce(expenses,0)::float8 expenses,
    coalesce((SELECT sum(income-outgoing) FROM flows WHERE m<=start),0)::float8 balance
    FROM periods LEFT JOIN flows f ON f.m=start LEFT JOIN sales s ON s.m=start ORDER BY start`,[month+'-01']);
  const {rows:entries}=await c.query(`SELECT id,source,category,description,amount::float8,due::text,
    paid_at,method,responsible,paid_name,voided_at FROM ad_finance
    WHERE (paid_at IS NULL AND voided_at IS NULL) OR
      to_char(coalesce(paid_at,voided_at) AT TIME ZONE 'America/Sao_Paulo','YYYY-MM')=$1
    ORDER BY coalesce(paid_at,voided_at) DESC NULLS FIRST,due,created_at DESC`,[month]);
  const {rows:closed}=await c.query(`SELECT id,opened_at,closed_at,opening::float8,expected::float8,counted::float8,opener,closer,note
    FROM ad_drawers WHERE to_char(closed_at AT TIME ZONE 'America/Sao_Paulo','YYYY-MM')=$1 ORDER BY closed_at DESC`,[month]);
  const {rows:orderEntries}=await c.query(`WITH received AS (
    SELECT order_id,sum(amount) amount FROM ad_order_receipts GROUP BY order_id
  )
  SELECT a.order_id AS id,a.order_id,'order' AS source,'Pedidos' AS category,'Pedido #'||left(a.order_id::text,8) AS description,
    (a.total-coalesce(r.amount,0))::float8 amount,a.due::text,NULL::timestamptz paid_at,NULL::text method,a.responsible,
    NULL::text paid_name,NULL::timestamptz voided_at
  FROM ad_order_accounts a LEFT JOIN received r USING(order_id) WHERE a.total>coalesce(r.amount,0)
  UNION ALL
  SELECT id,order_id,'order_receipt','Pedidos','Recebimento pedido #'||left(order_id::text,8),amount::float8,NULL,
    received_at,method,responsible,responsible,NULL FROM ad_order_receipts
  WHERE to_char(received_at AT TIME ZONE 'America/Sao_Paulo','YYYY-MM')=$1`,[month]);
  const {rows:[reconciliation]}=await c.query(`SELECT
    (SELECT count(*)::int FROM ad_orders o LEFT JOIN ad_order_accounts a ON a.order_id=o.id WHERE o.status='completed' AND a.order_id IS NULL) legacy,
    (SELECT count(*)::int FROM ad_order_accounts a JOIN ad_orders o ON o.id=a.order_id WHERE o.status<>'completed' OR a.total<>o.total_cents) divergent,
    (SELECT count(*)::int FROM ad_order_accounts a WHERE a.total<(SELECT coalesce(sum(amount),0) FROM ad_order_receipts WHERE order_id=a.order_id)) excessive`);
  return {months,entries:[...entries,...orderEntries],closed,drawer:await drawer(c),reconciliation,commercialEnabled:process.env.ALLOW_CHECKOUT==='true'};
}
