import {HttpError} from './http.mjs';
import {registerStock} from './stock.mjs';
import {batchYield} from '../recipe.mjs';

function check(ok,message,status=400){
  if(!ok)throw new HttpError(status,message);
}
function uuid(value){
  check(typeof value==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value),'Identificador inválido.');
  return value;
}
function pieces(value){
  check(typeof value==='string'&&/^\d{1,7}$/.test(value),'Use números inteiros para as peças.');
  return Number(value);
}
export async function productionData(c){
  const jobs=await c.query(`SELECT j.*,j.due::text AS deadline,o.status AS sale_status,b.report
    FROM ad_production j LEFT JOIN ad_orders o ON o.id=j.sale
    LEFT JOIN ad_batch_costs b ON b.operation=j.operation
    ORDER BY (j.stage IN ('done','cancelled')),j.due,j.created_at DESC`);
  const sales=await c.query("SELECT id,items FROM ad_orders WHERE status IN ('confirmed','preparing') ORDER BY created_at");
  const items=await c.query('SELECT * FROM ad_stock ORDER BY name,code');
  const recipes=await c.query('SELECT product,version,pieces,inputs,extra FROM ad_recipes ORDER BY version DESC');
  return {jobs:jobs.rows,sales:sales.rows,items:items.rows,recipes:recipes.rows};
}

export async function updateProduction(c,user,data){
  const id=uuid(data.id),stage=data.stage;
  const history=JSON.stringify([{stage,actor:user.id,name:user.name,at:new Date().toISOString()}]);
  if(stage==='planned'){
    const planned=pieces(data.planned);
    check(planned>0,'Planeje ao menos uma peça.');
    const due=data.due;
    check(typeof due==='string'&&/^[1-9]\d{3}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due))&&
      new Date(due).toISOString().slice(0,10)===due,'Preencha a data prevista.');
    const {rows:[p]}=await c.query("SELECT code,id FROM ad_products WHERE id=$1 AND status='active' FOR SHARE",[uuid(data.product)]);
    check(p,'Selecione um produto ativo.');
    if(data.sale){
      const {rows:[sale]}=await c.query("SELECT items FROM ad_orders WHERE id=$1 AND status IN ('confirmed','preparing') FOR UPDATE",[uuid(data.sale)]);
      const line=sale?.items.find(i=>i.code===p.code);
      check(line,'O pedido não está aberto para este produto.',409);
      const {rows:[used]}=await c.query(`SELECT coalesce(sum(coalesce((b.report->>'pieces')::int,j.planned)),0) n
        FROM ad_production j LEFT JOIN ad_batch_costs b ON b.operation=j.operation
        WHERE j.sale=$1 AND j.product=$2 AND j.stage<>'cancelled'`,[data.sale,p.id]);
      check(Number(used.n)+planned<=line.quantity,'O total planejado excede a quantidade pendente do pedido.',409);
    }
    await c.query(`INSERT INTO ad_production(id,product,version,sale,planned,due,stage,history)
      VALUES($1,$2,(SELECT max(version) FROM ad_recipes WHERE product=$2),$3,$4,$5,'planned',$6)`,
      [id,p.id,data.sale||null,planned,due,history]);
    return id;
  }
  const {rows:[job]}=await c.query('SELECT * FROM ad_production WHERE id=$1 FOR UPDATE',[id]);
  const next={planned:['started','cancelled'],started:['drying','done'],drying:['done']};
  check(job&&job.stage===data.from&&next[job.stage]?.includes(stage),'Etapa indisponível. Atualize as ordens.',409);
  if(stage==='started'&&job.sale){
    const sale=await c.query("SELECT id FROM ad_orders WHERE id=$1 AND status IN ('confirmed','preparing') FOR SHARE",[job.sale]);
    check(sale.rowCount,'O pedido não está mais em produção. Cancele a ordem planejada.',409);
  }
  if(stage==='done'){
    const result=batchYield(data.quantity,data.lost);
    check(result,'Informe total fabricado positivo e perdas inteiras até o total.');
    const {gross:total,lost}=result;
    const lossReason=lost?data.lossReason:'';
    check(typeof lossReason==='string'&&(!lost||lossReason.trim())&&lossReason.length<=200&&!lossReason.includes('\0'),'Informe o motivo das perdas.');
    await registerStock(c,user,{...data,id,item:job.product,action:'produção',reason:'OP '+id.slice(0,8),
      quantity:String(total-lost)},{...job,lost,lossReason:lossReason.trim()});
  }
  await c.query('UPDATE ad_production SET stage=$2,history=history || $3::jsonb,operation=$4 WHERE id=$1',
    [id,stage,history,stage==='done'?id:null]);
  return id;
}
