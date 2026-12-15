import {HttpError} from './http.mjs';
import {parseAmount,payments} from '../pos.mjs';
import {profitability} from './profit.mjs';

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
    const rates=['payment','tax','commission'].reduce((sum,k)=>sum+parseAmount(price.inputs[k]),0);
    cost+=(unit+parseAmount(price.inputs.fixed))*line.quantity+rates*line.amount/10000;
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
async function drawer(c){
  return (await c.query(`SELECT id,opener,opened_at,opening::float8,
    (opening+coalesce((SELECT sum(amount) FROM ad_finance WHERE paid_at>=opened_at AND method='dinheiro'),0))::float8 expected
    FROM ad_drawers WHERE closed_at IS NULL`)).rows[0]??null;
}

export async function financeAction(c,user,d){
  const {id,action}=d;
  check(typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id),'Identificador inválido.');
  await financeLock(c);
  const amount=parseAmount(d.amount);
  const args=[id,user.id,user.name];
  if(action==='open'||action==='close'){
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
    SELECT *,date_trunc('month',paid_at AT TIME ZONE 'America/Sao_Paulo')::date AS m
    FROM ad_finance WHERE paid_at IS NOT NULL
  ), flows AS (
    SELECT m,sum(greatest(amount,0)) AS income,sum(greatest(-amount,0)) AS outgoing,
      sum(amount) FILTER(WHERE source='manual' AND amount>0) AS other,
      sum(-amount) FILTER(WHERE source='manual' AND amount<0) AS expenses
    FROM flow GROUP BY m
  ), per_sale AS (
    SELECT date_trunc('month',created_at AT TIME ZONE 'America/Sao_Paulo')::date AS m,
      sale,sum(amount) AS amount,sum(CASE WHEN amount>0 THEN cost ELSE -cost END) AS cost
    FROM ad_finance WHERE source IN ('sale','refund') GROUP BY 1,sale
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
  return {months,entries,closed,drawer:await drawer(c)};
}
