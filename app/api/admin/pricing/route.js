import {profitability} from '../../../../lib/server/profit.mjs';
import {db,transaction} from '../../../../lib/server/db.mjs';
import {body,handle,json,requireUser,HttpError} from '../../../../lib/server/http.mjs';
import {calculatePrice,costs,fees} from '../../../../lib/pricing.mjs';

async function access(req){
  const user=await requireUser();
  if(user.role!=='admin')throw new HttpError(403,'Acesso exclusivo do administrador.');
  if(req.method==='GET'&&new URL(req.url).searchParams.has('panel'))return {id:null,user};
  const id=new URL(req.url).searchParams.get('id');
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw new HttpError(400,'Produto inválido.');
  return {id,user};
}
export function GET(req){
  return handle(async()=>{
    const {id}=await access(req);
    if(!id)return json({rows:await profitability(db())});
    const {rows}=await db().query('SELECT code,name,kind,width_cm,height_cm,revision FROM ad_products WHERE id=$1',[id]);
    if(!rows.length)throw new HttpError(404,'Produto não encontrado.');
    const history=await db().query('SELECT version,inputs,result,created_at FROM ad_pricing WHERE product_id=$1 ORDER BY version DESC LIMIT 50',[id]);
    return json({product:rows[0],history:history.rows,live:(await profitability(db(),id))[0]});
  });
}
export function PUT(req){
  return handle(async()=>{
    const {id,user}=await access(req);
    const data=await body(req,8192);
    if(!data?.inputs||!Number.isInteger(data.version))throw new HttpError(400,'Dados incompletos.');
    const keys=['mode','fixed','margin','price',...Object.keys(fees),
      ...(data.inputs.mode==='recipe'?['produced','millis','recipeVersion']:data.inputs.mode==='batch'?['produced','lost',...Object.keys(costs)]:['unit'])];
    const inputs=Object.fromEntries(keys.map(k=>[k,data.inputs[k]]));
    let result;
    try{result=calculatePrice(inputs);}catch(e){throw new HttpError(400,e.message);}
    return transaction(async c=>{
      const product=await c.query('SELECT revision FROM ad_products WHERE id=$1 FOR UPDATE',[id]);
      const latest=await c.query('SELECT max(version) AS version FROM ad_pricing WHERE product_id=$1',[id]);
      if(product.rows[0]?.revision!==data.revision||(latest.rows[0].version??0)!==data.version)
        throw new HttpError(409,'O cadastro mudou. Recarregue a página antes de salvar.');
      if(inputs.mode==='recipe'){
        await c.query('SELECT pg_advisory_xact_lock(38008)');
        const [current]=await profitability(c,id);
        if(!current?.source||Object.entries(current.source).some(([k,v])=>inputs[k]!==v))
          throw new HttpError(409,'Ficha ou custos alterados. Recarregue e revise o preço.');
      }
      const version=data.version+1;
      const {rows}=await c.query('INSERT INTO ad_pricing(product_id,version,actor_id,inputs,result) VALUES($1,$2,$3,$4,$5) RETURNING version,inputs,result,created_at',
        [id,version,user.id,inputs,result]);
      await c.query('UPDATE ad_products SET price_cents=$2 WHERE id=$1',[id,result.price]);
      await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[user.id,'pricing.saved',{id,version}]);
      return json(rows[0]);
    });
  });
}
