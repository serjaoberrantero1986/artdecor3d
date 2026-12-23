import {financeAction,financeData,postPurchase} from '../../../../../lib/server/finance.mjs';
import {posData,posChange} from '../../../../../lib/server/pos.mjs';
import {productionData,updateProduction} from '../../../../../lib/server/production.mjs';
import {profitability} from '../../../../../lib/server/profit.mjs';
import {availability} from '../../../../../lib/server/order-stock.mjs';
import {purchaseStock,registerStock} from '../../../../../lib/server/stock.mjs';
import {body,handle,HttpError,json,requireUser} from '../../../../../lib/server/http.mjs';
import {db,transaction} from '../../../../../lib/server/db.mjs';
import {validEmail} from '../../../../../lib/server/security.mjs';
import {modules,units,amount,today,lineTotal} from '../../../../../lib/management';

function check(ok,message='Confira os dados informados.',status=400){
  if(!ok)throw new HttpError(status,message);
}
function value(s,max=120){
  check(typeof s==='string'&&s.length<=max&&!s.includes('\0'));
  return s.trim();
}
function uuid(id){
  check(typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id));
  return id;
}
async function access(params){
  const user=await requireUser();
  check(user.role==='admin','Acesso exclusivo do administrador.',403);
  const {module:kind}=await params;
  check(Object.hasOwn(modules,kind),'Módulo não encontrado.',404);
  return {user,kind};
}
export function GET(req,{params}){
  return handle(async()=>{
    const {kind}=await access(params);
    if(kind==='financeiro')return transaction(async c=>{
      await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
      return json(await financeData(c,new URL(req.url).searchParams.get('month')??today().slice(0,7)));
    });
    if(kind==='pdv')return json(await posData(db(),Number(new URL(req.url).searchParams.get('page')||0)));
    if(kind==='producao')return json(await productionData(db()));
    if(kind==='estoque'){
      const items=(await db().query('SELECT * FROM ad_stock ORDER BY kind,name,code')).rows;
      const balances=await availability(db());
      for(const item of items)if(item.kind==='produto'){const b=balances.get(item.code);item.reserved=b?.reserved??0;item.available=b?.available??0;item.shortage=b?.shortage??0;}
      const params=new URL(req.url).searchParams;
      const item=params.get('item'),page=Number(params.get('page')||0);
      check(Number.isInteger(page)&&page>=0&&page<1000000);
      const recipes=(await db().query('SELECT product,version,pieces,inputs,extra,responsible,created_at FROM ad_recipes ORDER BY version DESC')).rows;
      const events=(await db().query(`SELECT e.*,b.version,b.report FROM ad_stock_events e
        LEFT JOIN ad_batch_costs b USING(operation) WHERE ($1::uuid IS NULL OR item=$1)
        ORDER BY happened DESC,operation,item LIMIT 31 OFFSET $2`,[item?uuid(item):null,page*30])).rows;
      return json({items,recipes,events:events.slice(0,30),more:events.length>30});
    }
    if(kind==='painel'){
      const {rows}=await db().query(`SELECT
        (SELECT count(*)::int FROM ad_finance WHERE paid_at IS NULL AND voided_at IS NULL
          AND due<(now() AT TIME ZONE 'America/Sao_Paulo')::date) overdue,
        (SELECT count(*)::int FROM ad_production WHERE stage NOT IN ('done','cancelled')) production,
        (SELECT count(*)::int FROM ad_stock WHERE low) low,
        (SELECT count(*) FROM ad_customers)::int + (SELECT count(*) FROM ad_directory WHERE kind='clientes' AND active)::int customers,
        (SELECT count(*)::int FROM ad_directory WHERE kind='fornecedores' AND active) suppliers,
        (SELECT count(*)::int FROM ad_directory WHERE kind='insumos' AND active) materials,
        (SELECT count(*)::int FROM ad_products WHERE published AND status='active') products,
        (SELECT count(*)::int FROM ad_orders WHERE status='pending') pending,
        (SELECT count(*)::int FROM ad_orders) orders,
        count(*)::int AS count,coalesce(sum(total_cents),0)::text AS month
        FROM ad_purchases WHERE cancelled_at IS NULL AND bought>=date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo')::date`);
      const warnings=(await profitability(db())).filter(p=>p.alert).length;
      return json({summary:{...rows[0],warnings},entries:[],purchases:[]});
    }
    const history=kind==='compras'||kind==='relatorios';
    const {rows:entries}=await db().query('SELECT * FROM ad_directory WHERE kind=ANY($1) ORDER BY name',
      [history?['fornecedores','insumos']:[kind]]);
    if(kind==='clientes'){
      const web=await db().query(`SELECT owner_id AS id,revision,true AS web,true AS active,
        'clientes' AS kind,profile->>'name' AS name,profile->>'phone' AS phone,email,
        coalesce(profile->'addresses'->0->>'city','') AS city,'' AS category,'' AS unit,'' AS notes
        FROM ad_customers JOIN ad_users ON ad_users.id=owner_id ORDER BY name`);
      entries.push(...web.rows);
    }
    const purchases=history?(await db().query(`SELECT id,supplier_id,material_id,supplier,material,unit,
      bought::text,quantity,unit_cents,total_cents,reference,cancelled_at IS NOT NULL AS cancelled
      FROM ad_purchases ORDER BY bought DESC,created_at DESC`)).rows:[];
    return json({entries,purchases});
  });
}

async function directory(c,kind,data){
  const name=value(data.name),material=kind==='insumos';
  check(name&&typeof data.active==='boolean','Informe o nome.');
  const phone=material?'':value(data.phone,24).replace(/[ ()+-]/g,'');
  check(!phone||/^\d{10,13}$/.test(phone),'Confira o telefone com DDD.');
  if(data.web===true){
    check(kind==='clientes'&&phone);
    const r=await c.query(`UPDATE ad_customers SET profile=profile||jsonb_build_object('name',$1::text,'phone',$2::text),
      revision=revision+1 WHERE owner_id=$3 AND revision=$4`,[name,phone,uuid(data.id),data.revision]);
    check(r.rowCount,'Cadastro alterado. Recarregue a página.',409);
    return data.id;
  }
  const email=material?'':value(data.email,254).toLowerCase();
  check(!email||validEmail(email),'Confira o e-mail.');
  const unit=material?value(data.unit,12):'';
  check(!material||units.includes(unit),'Escolha a unidade.');
  const args=[kind,name,email,phone,material?'':value(data.city),value(data.category),unit,value(data.notes,500),data.active];
  const r=data.id?await c.query(`UPDATE ad_directory SET name=$2,email=$3,phone=$4,city=$5,
    category=$6,notes=$8,active=$9,revision=revision+1
    WHERE kind=$1 AND id=$10 AND revision=$11 AND unit=$7 RETURNING id`,[...args,uuid(data.id),data.revision]):
    await c.query(`INSERT INTO ad_directory(kind,name,email,phone,city,category,unit,notes,active)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,args);
  check(r.rowCount,'Cadastro alterado ou unidade incompatível. Recarregue a página.',409);
  return r.rows[0].id;
}
async function purchase(c,data){
  const id=uuid(data.id);
  if(data.cancel===true){
    const r=await c.query('UPDATE ad_purchases SET cancelled_at=now() WHERE id=$1 AND cancelled_at IS NULL',[id]);
    check(r.rowCount,'Compra inexistente ou já cancelada.',409);
    return id;
  }
  const date=value(data.bought,10);
  check(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=today()&&Number.isFinite(Date.parse(date))&&
    new Date(date).toISOString().slice(0,10)===date,'Informe uma data válida até hoje.');
  const q=value(data.quantity,11),price=value(data.price,10);
  check(lineTotal(q,price)>0,'Informe quantidade positiva e preço em reais com até duas casas decimais.');
  const r=await c.query(`INSERT INTO ad_purchases(id,supplier_id,material_id,supplier,material,unit,bought,quantity,unit_cents,reference)
    SELECT $1,s.id,m.id,s.name,m.name,m.unit,$4,$5,$6,$7 FROM ad_directory s CROSS JOIN ad_directory m
    WHERE s.id=$2 AND s.kind='fornecedores' AND s.active AND m.id=$3 AND m.kind='insumos' AND m.active
    FOR SHARE OF s,m`,[id,uuid(data.supplier_id),uuid(data.material_id),date,q.replace(',','.'),amount(price,2),value(data.reference)]);
  check(r.rowCount,'Selecione fornecedor e insumo ativos.');
  return id;
}
export function POST(req,{params}){
  return handle(async()=>{
    const {user,kind}=await access(params);
    check(!['painel','relatorios'].includes(kind));
    const data=await body(req,['estoque','producao','pdv'].includes(kind)?16384:8192);
    check(data&&typeof data==='object'&&!Array.isArray(data));
    try{
      return await transaction(async c=>{
        if(kind==='financeiro')return json(await financeAction(c,user,data));
        if(kind==='pdv')return json(await posChange(c,user,data));
        if(kind==='producao')return json({id:await updateProduction(c,user,data)});
        if(kind==='estoque')return json({id:await registerStock(c,user,data)});
        const id=kind==='compras'?await purchase(c,data):await directory(c,kind,data);
        if(kind==='compras'){
          await purchaseStock(c,user,id,data.cancel===true);
          await postPurchase(c,user,id,data.cancel===true);
        }
        const action=kind==='compras'?(data.cancel?'cancel':'create'):(data.id?'update':'create');
        await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[user.id,kind+'.'+action,{id}]);
        return json({id});
      });
    }catch(e){
      if(e.code==='23505')throw new HttpError(409,'Registro duplicado. Confira a lista antes de repetir.');
      throw e;
    }
  });
}
