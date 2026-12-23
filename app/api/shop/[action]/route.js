import {deliver,returnOrderStock} from '../../../../lib/server/stock.mjs';
import {postOrder,financeLock} from '../../../../lib/server/finance.mjs';
import {availability,canSupply,stockLock} from '../../../../lib/server/order-stock.mjs';
import {guestKey} from '../../../../lib/server/guest-cart.mjs';
import {db,transaction} from '../../../../lib/server/db.mjs';
import {body,handle,json,session,requireUser,HttpError} from '../../../../lib/server/http.mjs';
import {transitions} from '../../../../lib/shop';

function check(condition,message='Dados inválidos.',status=400){
  if(!condition)throw new HttpError(status,message);
}
function text(value,max=100,min=1){
  check(typeof value==='string'&&value.trim().length>=min&&value.length<=max&&!value.includes('\0'),'Confira os dados de contato e endereço.');
  return value.trim();
}
function profile(data){
  const name=text(data?.name),phone=text(data?.phone,24).replace(/[ ()+-]/g,'');
  check(/^\d{10,13}$/.test(phone),'Informe o telefone com DDD.');
  check(Array.isArray(data.addresses)&&data.addresses.length<=8,'Limite de oito endereços.');
  const addresses=data.addresses.map(a=>{
    const state=text(a?.state,2).toUpperCase(),zip=text(a?.zip,9).replace('-','');
    check(/^[A-Z]{2}$/.test(state)&&/^\d{8}$/.test(zip),'Confira a UF e o CEP.');
    return {street:text(a.street,140),number:text(a.number,12),extra:text(a.extra,80,0),district:text(a.district),city:text(a.city),state,zip};
  });
  return {name,phone,addresses};
}
async function view(client,cart,lock=false){
  const {items,revision}=cart??{items:{},revision:0};
  const {rows}=await client.query(`SELECT code,storefront,availability FROM ad_products WHERE code=ANY($1)
    AND published AND status='active' ORDER BY code${lock?' FOR SHARE':''}`,[Object.keys(items)]);
  const products=new Map(rows.map(p=>[p.code,p]));
  const balances=await availability(client,Object.keys(items));
  let total=0,available=true;
  const lines=Object.entries(items).map(([code,quantity])=>{
    const product=products.get(code),p=product?.storefront;
    const mode=product?.availability??'unspecified';
    const enough=mode!=='ready'||(balances.get(code)?.available??0)>=quantity;
    const price=p?.price??null;
    if(!Number.isSafeInteger(price)||price<=0)available=false;
    else total+=price*quantity;
    return {code,name:p?.name??code,price,quantity,image:p?.image??'',availability:mode,enough};
  });
  check(Number.isSafeInteger(total)&&total<=999999999999,'Valor acima do limite. Reduza as quantidades.');
  return {items:lines,total:available?total:null,revision,canCheckout:available&&total>0&&lines.every(l=>l.enough)};
}
export function GET(req,{params}){
  return handle(async()=>{
    const {action}=await params;
    const u=action==='basket'?await session():await requireUser();
    if(!u){
      const hash=await guestKey();
      const cart=hash?(await db().query('SELECT items,revision FROM ad_guest_carts WHERE token_hash=$1 AND expires_at>now()',[hash])).rows[0]:null;
      return json(await view(db(),cart));
    }
    if(action==='cart'||action==='basket'){
      const {rows}=await db().query('SELECT items,revision FROM ad_carts WHERE owner_id=$1',[u.id]);
      return json(await view(db(),rows[0]));
    }
    if(action==='profile'){
      const {rows}=await db().query('SELECT profile,revision FROM ad_customers WHERE owner_id=$1',[u.id]);
      return json(rows[0]??{profile:{name:u.name,phone:'',addresses:[]},revision:0});
    }
    check(['orders','manage'].includes(action),'Não encontrado.',404);
    const admin=action==='manage';
    check(!admin||u.role==='admin','Acesso restrito.',403);
    const page=Number(new URL(req.url).searchParams.get('page')??0);
    check(Number.isInteger(page)&&page>=0&&page<=100000);
    const {rows}=await db().query(`SELECT o.id,customer,delivery,items,total_cents::float8 AS total,status,created_at,
      EXISTS(SELECT 1 FROM ad_order_returns r WHERE r.order_id=o.id) returned
      FROM ad_orders o WHERE owner_id=$1 OR $2 ORDER BY created_at DESC,id LIMIT 21 OFFSET $3`,[u.id,admin,page*20]);
    return json({orders:rows.slice(0,20),more:rows.length>20});
  });
}
export function POST(req,{params}){
  return handle(async()=>{
    const {action}=await params;
    if(['add','cart','profile','checkout'].includes(action)&&process.env.ALLOW_CHECKOUT!=='true')throw new HttpError(403,'Compras online em preparação.');
    const u=['add','cart'].includes(action)?await session():await requireUser();
    const data=await body(req,32768);
    check(data&&typeof data==='object');
    return transaction(async c=>{
      if(action==='manage'){
        check(u.role==='admin','Acesso restrito.',403);
        check(typeof data.id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(data.id));
        const returning=data.from==='completed'&&data.to==='returned';
        check(returning||(Object.hasOwn(transitions,data.from)&&typeof data.from==='string'&&transitions[data.from].includes(data.to)),'Mudança de situação inválida.');
        await stockLock(c);
        await financeLock(c);
        const {rows:[order]}=await c.query('SELECT items,status,total_cents FROM ad_orders WHERE id=$1 FOR UPDATE',[data.id]);
        check(order&&order.status===data.from,'Pedido alterado. Atualize a página.',409);
        if(returning){
          check(process.env.ALLOW_CHECKOUT==='true','Devoluções comerciais ainda bloqueadas.',403);
          const reason=text(data.reason,200);
          check(data.allSaleable===true,'Confirme a devolução integral das peças em condição de revenda.');
          check((await c.query('SELECT 1 FROM ad_order_accounts WHERE order_id=$1',[data.id])).rowCount,'Pedido legado sem vínculo. Exige conciliação.',409);
          const inserted=await c.query('INSERT INTO ad_order_returns(order_id,reason,actor,responsible) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[data.id,reason,u.id,u.name]);
          check(inserted.rowCount,'Devolução já registrada.',409);
          await returnOrderStock(c,u,data.id,order.items,reason);
          await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[u.id,'order.returned',{id:data.id,reason}]);
          return json({ok:true});
        }
        const required=data.to==='confirmed'?order.items.filter(i=>i.availability==='ready'):
          ['ready','completed'].includes(data.to)?order.items:[];
        if(required.length){
          const balances=await availability(c,required.map(i=>i.code),data.id,data.to!=='confirmed');
          check(canSupply(required,balances),'Saldo insuficiente para este pedido. Confira estoque e outras reservas.',409);
        }
        await c.query('UPDATE ad_orders SET status=$1,updated_at=now() WHERE id=$2',[data.to,data.id]);
        if(data.to==='completed'){
          check(process.env.ALLOW_CHECKOUT==='true','Conclusão comercial ainda bloqueada.',403);
          await deliver(c,u,data.id,order.items);
          await postOrder(c,u,data.id,order);
        }
        await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[u.id,'order.status',{id:data.id,from:data.from,to:data.to}]);
        return json({ok:true});
      }
      if(action==='profile'){
        const clean=profile(data.profile);
        const r=data.revision===0?
          await c.query('INSERT INTO ad_customers(owner_id,profile) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING revision',[u.id,clean]):
          await c.query('UPDATE ad_customers SET profile=$2,revision=revision+1 WHERE owner_id=$1 AND revision=$3 RETURNING revision',[u.id,clean,data.revision]);
        check(r.rowCount,'Cadastro alterado em outra sessão. Atualize a página.',409);
        return json({profile:clean,revision:r.rows[0].revision});
      }
      check(['add','cart','checkout'].includes(action),'Não encontrado.',404);
      const owner=u?.id??await guestKey(true);
      if(!u)await c.query('DELETE FROM ad_guest_carts WHERE expires_at<=now()');
      const table=u?'ad_carts':'ad_guest_carts',key=u?'owner_id':'token_hash';
      await c.query(`INSERT INTO ${table}(${key}) VALUES($1) ON CONFLICT DO NOTHING`,[owner]);
      const {rows:[cart]}=await c.query(`SELECT items,revision FROM ${table} WHERE ${key}=$1 FOR UPDATE`,[owner]);
      if(action==='checkout'){
        check(Number.isInteger(data.revision)&&data.revision>0);
        const previous=await c.query('SELECT id FROM ad_orders WHERE owner_id=$1 AND cart_revision=$2',[u.id,data.revision]);
        if(previous.rowCount)return json(previous.rows[0]);
        check(cart.revision===data.revision,'O carrinho mudou. Atualize a página.',409);
        await stockLock(c);
        const current=await view(c,cart,true);
        check(current.total&&current.total===data.total&&current.items.every(i=>data.prices?.[i.code]===i.price),
          'Preço ou disponibilidade alterados. Atualize a página e confira o carrinho.',409);
        check(current.canCheckout,'Quantidade indisponível à pronta entrega. Revise o carrinho.',409);
        const {rows:[info]}=await c.query('SELECT profile,revision FROM ad_customers WHERE owner_id=$1 FOR SHARE',[u.id]);
        check(info&&info.revision===data.profileRevision,'Salve e confira seus dados antes de finalizar.',409);
        const {name,phone,addresses}=info.profile;
        check(['delivery','pickup'].includes(data.delivery));
        const address=data.delivery==='delivery'?addresses[data.index]:undefined;
        check(data.delivery==='pickup'||(Number.isInteger(data.index)&&address),'Selecione um endereço.');
        const customer={name,phone,email:u.email,address};
        const lines=current.items.map(({code,name,quantity,price,availability})=>({code,name,quantity,price,availability}));
        const r=await c.query(`INSERT INTO ad_orders(owner_id,cart_revision,customer,delivery,items,total_cents)
          VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,[u.id,cart.revision,customer,data.delivery,JSON.stringify(lines),current.total]);
        await c.query("UPDATE ad_carts SET items='{}',revision=revision+1 WHERE owner_id=$1",[u.id]);
        await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[u.id,'order.created',r.rows[0]]);
        return json(r.rows[0],201);
      }
      const add=action==='add';
      check(add||data.revision===cart.revision,'O carrinho mudou. Atualize a página.',409);
      check(data.items&&typeof data.items==='object'&&!Array.isArray(data.items));
      const changes=Object.entries(data.items);
      check(changes.length>0&&changes.length<=100);
      for(const [code,qty] of changes){
        check(/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(code)&&Number.isInteger(qty)&&qty>=(add?1:0));
        const old=cart.items[code]??0;
        check(add||old>0);
        const next=add?old+qty:qty;
        check(next<=1000000,'Limite de um milhão de peças por modelo.');
        if(next)cart.items[code]=next;
        else delete cart.items[code];
      }
      check(Object.keys(cart.items).length<=100,'Limite de 100 modelos diferentes.');
      const result=await view(c,cart,true);
      for(const [code,qty] of changes)if(qty){
        const item=result.items.find(i=>i.code===code);
        check(item?.price&&(!add||data.prices?.[code]===item.price),'Modelo ou preço indisponível. Atualize a página.',409);
      }
      await c.query(`UPDATE ${table} SET items=$2,revision=revision+1 WHERE ${key}=$1`,[owner,cart.items]);
      return json({...result,revision:cart.revision+1});
    });
  });
}
