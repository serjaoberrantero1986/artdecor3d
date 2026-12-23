import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {ownerPool,assertLocal} from './dev-db.mjs';

assertLocal(process.env.DATABASE_URL);
const origin='http://localhost:3000';
assert.equal(process.env.APP_ORIGIN,origin);
assert.equal(process.env.ALLOW_REGISTRATION,'true');
const db=ownerPool(),tag=randomUUID();
const code='T'+tag.slice(0,8).toUpperCase();
const emails=['buyer','admin'].map(role=>role+'-'+tag+'@example.invalid');
const ids=[];
let product;
async function request(action,cookie,data,status=200){
  const res=await fetch(origin+'/api/'+action,{
    method:data?'POST':'GET',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined
  });
  const response=await res.json();
  assert.equal(res.status,status,action+' '+(response.error??''));
  if(action==='account/register'){
    ids.push(response.user.id);
    return res.headers.get('set-cookie').split(';')[0];
  }
  return response;
}
try{
  const register=email=>request('account/register','',{email,name:'Teste local',password:randomUUID()},201);
  const buyer=await register(emails[0]),admin=await register(emails[1]);
  await db.query("UPDATE ad_users SET role='admin' WHERE id=$1",[ids[1]]);
  await request('shop/cart','',null,401);
  await request('shop/manage',buyer,null,403);
  const fixture=await db.query(`INSERT INTO ad_products(code,name,kind,width_cm,height_cm,description,status,price_cents,gallery)
    VALUES($1,'Teste local','area',50,25,'Teste local','active',425,$2) RETURNING id`,
    [code,JSON.stringify([{src:'/images/logo.png',alt:'Teste',label:'Teste',illustrative:true}])]);
  product=fixture.rows[0].id;
  const add={items:{[code]:2},prices:{[code]:425}};
  await request('shop/add',buyer,add,409);
  await db.query('UPDATE ad_products p SET storefront=ad_public_product(p),published=true WHERE id=$1',[product]);
  await request('shop/add',buyer,add,409);
  const setPrice=n=>db.query("UPDATE ad_products SET storefront=storefront||jsonb_build_object('price',$2::int) WHERE id=$1",[product,n]);
  await setPrice(425);
  const cart=await request('shop/add',buyer,add);
  assert.equal(cart.total,850);
  assert.equal((await request('shop/cart',admin)).items.length,0);
  await request('shop/cart',buyer,{revision:0,items:{[code]:0}},409);
  const profile={name:'Teste',phone:'11999999999',addresses:[{street:'Rua teste',number:'1',extra:'',district:'Teste',state:'SP',city:'Teste',zip:'00000000'}]};
  await request('shop/profile',buyer,{profile,revision:0});
  assert.equal((await request('shop/profile',admin)).revision,0);
  const checkout={revision:cart.revision,profileRevision:1,delivery:'delivery',index:0,total:850,prices:add.prices};
  await request('shop/checkout',buyer,{...checkout,total:1},409);
  await setPrice(500);
  await request('shop/checkout',buyer,checkout,409);
  await setPrice(425);
  // Duas finalizações simultâneas da mesma revisão devem gerar um só pedido.
  const checkoutRace=await Promise.all([1,2].map(async()=>{
    const r=await fetch(origin+'/api/shop/checkout',{method:'POST',headers:{Origin:origin,Cookie:buyer,'Content-Type':'application/json'},body:JSON.stringify(checkout)});
    return {status:r.status,data:await r.json()};
  }));
  assert.deepEqual(checkoutRace.map(r=>r.status).sort(),[200,201]);
  assert.equal(checkoutRace[0].data.id,checkoutRace[1].data.id);
  const order=checkoutRace.find(r=>r.status===201).data;
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_orders WHERE owner_id=$1',[ids[0]])).rows[0].n),1);
  assert.equal((await request('shop/checkout',buyer,checkout)).id,order.id);
  assert.equal((await request('shop/cart',buyer)).items.length,0);
  await setPrice(600);
  const list=await request('shop/orders',buyer);
  assert.equal(list.orders.length,1);
  assert.equal(list.orders[0].total,850);
  assert.equal(list.orders[0].items[0].price,425);
  assert.equal((await request('shop/orders',admin)).orders.length,0);
  const change={id:order.id,from:'pending',to:'confirmed'};
  await request('shop/manage',buyer,change,403);
  await request('shop/manage',admin,{...change,to:'completed'},400);
  await request('shop/manage',admin,change);
  await request('shop/manage',admin,change,409);
  assert.equal((await request('shop/orders',buyer)).orders[0].status,'confirmed');
  const jobs='admin/management/producao';
  const plan={id:randomUUID(),stage:'planned',product,sale:order.id,planned:'2',due:'2027-01-15'};
  await request(jobs,buyer,plan,403);
  await request(jobs,admin,plan);
  await request(jobs,admin,{...plan,id:randomUUID()},409);
  await request(jobs,admin,{id:plan.id,from:'planned',stage:'cancelled'});
  const move=(from,to,status)=>request('shop/manage',admin,{id:order.id,from,to},status);
  await move('confirmed','preparing');
  await move('preparing','ready',409);
  assert.equal((await request('shop/orders',buyer)).orders[0].status,'preparing');
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_stock_events WHERE operation=$1',[order.id])).rows[0].n),0);
  const inventory='admin/management/estoque';
  const count={action:'inventário',item:product,revision:'0',quantity:'2',id:randomUUID(),reason:'Teste'};
  await request(inventory,admin,{...count,quantity:'1,2'},400);
  await request(inventory,admin,count);
  await request(inventory,admin,{...count,id:randomUUID()},409);
  await move('preparing','ready');
  await move('ready','completed');
  await move('ready','completed',409);
  const item=(await request(inventory,admin)).items.find(i=>i.id===product);
  assert.equal(Number(item.balance),0);
  assert.equal(item.revision,'2');
  const pos='admin/management/pdv';
  await request(pos,buyer,null,403);
  await request(pos,buyer,{},403);
  await request(inventory,admin,{...count,id:randomUUID(),revision:'2'});
  const balance=async()=> (await request(pos,admin)).products.find(p=>p.id===product).balance;
  const sale={id:randomUUID(),action:'sell',channel:'whatsapp',payment:'dinheiro',customer:ids[0],
    items:[{id:product,quantity:2,price:425,minimum:null}],rate:1000,total:765,received:1000};
  await request(pos,admin,{...sale,received:764},400);
  await request(pos,admin,{...sale,payment:'pix'},400);
  await request(pos,admin,{...sale,items:[{...sale.items[0],price:100}]},409);
  await request(pos,admin,{...sale,total:100},400);
  const receipt=await request(pos,admin,sale);
  assert.equal(receipt.total,765);
  assert.equal(receipt.received-receipt.total,235);
  assert.equal(receipt.customer.id,ids[0]);
  assert.equal((await request(pos,admin,sale)).id,sale.id);
  await request(pos,admin,{...sale,received:1001},409);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_pos_sales WHERE id=$1',[sale.id])).rows[0].n),1);
  await request(pos,admin,{...sale,id:randomUUID()},409);
  assert.equal(await balance(),0);
  const finance='admin/management/financeiro';
  await request(finance,buyer,null,403);
  const account=(await request(finance,admin)).entries.find(e=>e.source==='order'&&e.order_id===order.id);
  assert.equal(account.amount,850);assert.equal(account.paid_at,null);
  const beforeReceipts=(await request(finance,admin)).months.at(-1);
  const part={action:'order_receive',id:randomUUID(),order:order.id,amount:'3,00',method:'pix',reference:'Teste sintético'};
  await request(finance,buyer,part,403);
  await request(finance,admin,{...part,amount:'8,51'},409);
  await request(finance,admin,part);
  await request(finance,admin,part); // reenvio idempotente
  await request(finance,admin,{...part,amount:'3,01'},409);
  const afterPart=await request(finance,admin);
  assert.equal(afterPart.entries.find(e=>e.source==='order'&&e.order_id===order.id).amount,550);
  assert.equal(afterPart.months.at(-1).income-beforeReceipts.income,300);
  assert.equal(afterPart.months.at(-1).revenue,beforeReceipts.revenue);
  const remaining={...part,id:randomUUID(),amount:'5,50',method:'dinheiro'};
  const racePayment=await Promise.all([remaining,{...remaining,id:randomUUID()}].map(async payload=>{
    const r=await fetch(origin+'/api/'+finance,{method:'POST',headers:{Origin:origin,Cookie:admin,'Content-Type':'application/json'},body:JSON.stringify(payload)});return r.status;
  }));
  assert.deepEqual(racePayment.sort(),[200,409]);
  const afterFull=await request(finance,admin);
  assert.equal(afterFull.entries.filter(e=>e.source==='order'&&e.order_id===order.id).length,0);
  assert.equal(afterFull.entries.filter(e=>e.source==='order_receipt'&&e.order_id===order.id).reduce((n,e)=>n+e.amount,0),850);
  assert.equal(afterFull.months.at(-1).income-beforeReceipts.income,850);
  assert.equal(afterFull.months.at(-1).revenue,beforeReceipts.revenue);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_order_accounts WHERE order_id=$1',[order.id])).rows[0].n),1);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_pos_sales WHERE id=$1',[order.id])).rows[0].n),0);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_stock_events WHERE operation=$1',[order.id])).rows[0].n),1);
  console.log('MOD06 OK — pedido único, conta a receber, parcial, reenvio, concorrência, receita e caixa separados.');
  const sales=async()=> (await request(finance,admin)).entries.filter(e=>e.description.includes(sale.id.slice(0,8)));
  assert.equal((await sales()).length,1);
  assert.equal((await sales())[0].amount,765);
  const cancel={action:'cancel',id:sale.id,reason:'Teste'};
  await request(pos,admin,{...cancel,reason:''},400);
  await request(pos,admin,cancel);
  await request(pos,admin,cancel,409);
  const refund=(await sales()).find(e=>e.source==='refund');
  assert.equal(refund.amount,-765);
  assert.equal(refund.paid_at,null);
  const settle={action:'settle',id:refund.id,method:'dinheiro'};
  await request(finance,admin,settle);
  await request(finance,admin,settle,409);
  assert.equal(await balance(),2);
  for(const payment of ['pix','debito','credito']){
    const row=await request(pos,admin,{...sale,id:randomUUID(),customer:null,channel:'loja',payment,received:765});
    await request(pos,admin,{...cancel,id:row.id});
  }
  assert.equal(await balance(),2);
  // Concorrência real por duas peças: somente uma venda pode consumir o saldo.
  const candidates=[{...sale,id:randomUUID()},{...sale,id:randomUUID()}];
  const race=await Promise.all(candidates.map(async data=>{
    const r=await fetch(origin+'/api/'+pos,{method:'POST',headers:{Origin:origin,Cookie:admin,'Content-Type':'application/json'},body:JSON.stringify(data)});
    return {status:r.status,data:await r.json(),id:data.id};
  }));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  const won=race.find(r=>r.status===200),lost=race.find(r=>r.status===409);
  assert.equal(await balance(),0);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_pos_sales WHERE id=$1',[lost.id])).rows[0].n),0);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_finance WHERE sale=$1',[lost.id])).rows[0].n),0);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_stock_events WHERE operation=$1',[lost.id])).rows[0].n),0);
  assert.equal(Number((await db.query("SELECT count(*) n FROM ad_finance WHERE sale=$1 AND source='sale'",[won.id])).rows[0].n),1);
  await request(pos,admin,{...cancel,id:won.id});
  assert.equal(await balance(),2);
  // Pronta entrega: solicitações pendentes não reservam, confirmação concorrente reserva uma só.
  await db.query("UPDATE ad_products SET availability='ready' WHERE id=$1",[product]);
  await setPrice(425);
  const a=await request('shop/add',buyer,add),b=await request('shop/add',admin,add);
  await request('shop/profile',admin,{profile,revision:0});
  const payload=c=>({...checkout,revision:c.revision});
  const oa=await request('shop/checkout',buyer,payload(a),201),ob=await request('shop/checkout',admin,payload(b),201);
  const pending=await balance();assert.equal(pending,2);
  const confirmations=await Promise.all([oa,ob].map(async o=>{
    const r=await fetch(origin+'/api/shop/manage',{method:'POST',headers:{Origin:origin,Cookie:admin,'Content-Type':'application/json'},body:JSON.stringify({id:o.id,from:'pending',to:'confirmed'})});
    return {id:o.id,status:r.status};
  }));
  assert.deepEqual(confirmations.map(x=>x.status).sort(),[200,409]);
  const winner=confirmations.find(x=>x.status===200),loser=confirmations.find(x=>x.status===409);
  assert.equal(await balance(),0);
  const reserved=(await request(inventory,admin)).items.find(i=>i.id===product);
  assert.equal(reserved.reserved,2);assert.equal(reserved.available,0);assert.equal(Number(reserved.balance),2);
  const blocked={...sale,id:randomUUID()};
  await request(pos,admin,blocked,409);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_pos_sales WHERE id=$1',[blocked.id])).rows[0].n),0);
  const stale=await request('shop/add',buyer,add);
  assert.equal(stale.canCheckout,false);
  await request('shop/checkout',buyer,payload(stale),409);
  const advance={action:'order_receive',id:randomUUID(),order:winner.id,amount:'2,00',method:'pix'};
  const revenueBeforeAdvance=(await request(finance,admin)).months.at(-1).revenue;
  await request(finance,admin,{action:'order_plan',id:winner.id,count:3,first:'2027-01-31'});
  await request(finance,admin,{action:'order_plan',id:winner.id,count:2,first:'2027-01-31'},409);
  await request(finance,admin,advance);
  const withAdvance=await request(finance,admin);
  assert.equal(withAdvance.months.at(-1).revenue,revenueBeforeAdvance);
  const terms=withAdvance.orderAccounts.find(o=>o.id===winner.id).installments;
  assert.deepEqual(terms.map(i=>i.amount),[284,283,283]);
  assert.equal(terms[0].remaining,84);assert.equal(terms[1].due,'2027-02-28');
  await request(finance,admin,{action:'order_reconcile',id:advance.id,amountCents:201,method:'pix',reference:'Synthetic'},409);
  await request(finance,admin,{action:'order_reconcile',id:advance.id,amountCents:200,method:'pix',reference:'Synthetic'});
  await request(finance,admin,{action:'order_reconcile',id:advance.id,amountCents:200,method:'pix',reference:'Synthetic'},409);
  await request('shop/manage',admin,{id:winner.id,from:'confirmed',to:'cancelled'});
  const refundDue=(await request(finance,admin)).entries.find(e=>e.order_id===winner.id&&e.source==='order_refund_due');
  assert.equal(refundDue.amount,-200);
  await request(finance,admin,{...advance,id:randomUUID()},409);
  const refundAdvance={...advance,action:'order_refund',id:randomUUID(),reason:'Teste cancelamento'};
  await request(finance,admin,{...refundAdvance,amount:'2,01'},409);
  await request(finance,admin,refundAdvance);
  await request(finance,admin,refundAdvance);
  assert.equal((await request(finance,admin)).entries.filter(e=>e.order_id===winner.id&&e.source==='order_refund_due').length,0);
  assert.equal(await balance(),2);
  await request('shop/manage',admin,{id:loser.id,from:'pending',to:'confirmed'});
  assert.equal(await balance(),0);
  await request('shop/manage',admin,{id:loser.id,from:'confirmed',to:'preparing'});
  await request('shop/manage',admin,{id:loser.id,from:'preparing',to:'ready'});
  await request('shop/manage',admin,{id:loser.id,from:'ready',to:'completed'});
  assert.equal(await balance(),0);
  assert.equal(Number((await db.query('SELECT count(*) n FROM ad_stock_events WHERE operation=$1',[loser.id])).rows[0].n),1);
  // Devolução integral de pedido concluído e reembolso são operações independentes.
  const returnPayload={id:order.id,from:'completed',to:'returned',reason:'Teste devolução',allSaleable:true};
  const beforeReturn=(await request(finance,admin)).months.at(-1);
  await request('shop/manage',admin,{...returnPayload,allSaleable:false},400);
  await request('shop/manage',admin,returnPayload);
  await request('shop/manage',admin,returnPayload,409);
  assert.equal(await balance(),2);
  assert.equal((await request('shop/orders',buyer)).orders.find(o=>o.id===order.id).returned,true);
  const afterReturn=await request(finance,admin);
  assert.equal(afterReturn.months.at(-1).revenue,beforeReturn.revenue-850);
  assert.equal(afterReturn.months.at(-1).outgoing,beforeReturn.outgoing);
  assert.equal(afterReturn.entries.find(e=>e.order_id===order.id&&e.source==='order_refund_due').amount,-850);
  const refundOrder={action:'order_refund',id:randomUUID(),order:order.id,amount:'8,50',method:'dinheiro',reason:'Teste'};
  await request(finance,admin,refundOrder);
  await request(finance,admin,refundOrder);
  assert.equal((await request(finance,admin)).months.at(-1).outgoing,beforeReturn.outgoing+850);
  assert.equal(await balance(),2);
  assert.equal(Number((await db.query("SELECT count(*) n FROM ad_stock_events WHERE operation=$1 AND action='estorno'",[order.id])).rows[0].n),1);
  console.log('MOD06 COMPLEMENTO OK — adiantamento, parcelas, conciliação manual, cancelamento, devolução e reembolso sem duplicidade.');
  console.log('MOD05 OK — confirmação concorrente, reserva lógica, PDV protegido, cancelamento libera e entrega baixa uma vez.');
  console.log('Q02 LOJA/PDV OK — checkout concorrente, entrega rejeitada sem efeitos, ID conflitante e disputa pelo estoque.');
  console.log('PDV OK — troco, desconto, permissões, pagamentos, reenvio, saldo e cancelamento.');
  console.log('Loja OK — isolamento, preço, endereço, revisões, pedido único, histórico e gestão.');
}finally{
  try{
    await db.query('DELETE FROM ad_pos_sales WHERE actor=ANY($1::uuid[])',[ids]);
    await db.query('DELETE FROM ad_stock_events WHERE actor=ANY($1::uuid[])',[ids]);
    if(product)await db.query('DELETE FROM ad_production WHERE product=$1',[product]);
    await db.query('DELETE FROM ad_order_reconciliation WHERE receipt_id IN (SELECT r.id FROM ad_order_receipts r JOIN ad_orders o ON o.id=r.order_id WHERE o.owner_id=ANY($1::uuid[]))',[ids]);
    await db.query('DELETE FROM ad_order_terms WHERE order_id IN (SELECT id FROM ad_orders WHERE owner_id=ANY($1::uuid[]))',[ids]);
    await db.query('DELETE FROM ad_order_returns WHERE order_id IN (SELECT id FROM ad_orders WHERE owner_id=ANY($1::uuid[]))',[ids]);
    await db.query('DELETE FROM ad_order_receipts WHERE order_id IN (SELECT id FROM ad_orders WHERE owner_id=ANY($1::uuid[]))',[ids]);
    await db.query('DELETE FROM ad_order_accounts WHERE order_id IN (SELECT id FROM ad_orders WHERE owner_id=ANY($1::uuid[]))',[ids]);
    await db.query('DELETE FROM ad_orders WHERE owner_id=ANY($1::uuid[])',[ids]);
    await db.query('DELETE FROM ad_users WHERE id=ANY($1::uuid[])',[ids]);
    if(product)await db.query('DELETE FROM ad_products WHERE id=$1',[product]);
  }finally{await db.end();}
}
