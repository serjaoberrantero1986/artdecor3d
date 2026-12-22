import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {ownerPool,assertLocal} from './dev-db.mjs';

assertLocal(process.env.DATABASE_URL);
const origin='http://localhost:3000';
assert.equal(process.env.APP_ORIGIN,origin);
assert.equal(process.env.ALLOW_REGISTRATION,'true');
const pool=ownerPool(),name='Teste-'+randomUUID(),email=name.toLowerCase()+'@example.invalid';
let cookie='';
async function request(path,data,status=200,method){
  const r=await fetch(origin+'/api/'+path,{method:method||(data?'POST':'GET'),
    headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:data?JSON.stringify(data):undefined});
  const result=await r.json();
  assert.equal(r.status,status,path+' '+(result.error??''));
  if(path==='account/register')cookie=r.headers.get('set-cookie').split(';')[0];
  return result;
}
const call=(kind,...args)=>request('admin/management/'+kind,...args);
const entry={name,email,phone:'11999999999',city:'Teste',active:true,notes:'',category:'Teste',unit:'kg'};
const id=randomUUID();
const drawerId=randomUUID();
const emptyMaterialName=name+'-sem-saldo';
try{
  await call('painel',null,401);
  await request('account/register',{email,name,password:randomUUID()},201);
  for(const role of ['customer','staff','admin']){
    await pool.query('UPDATE ad_users SET role=$1 WHERE email=$2',[role,email]);
    if(role!=='admin'){
      await request('admin/pricing?panel=1',null,403);
      await call('financeiro',null,403);
      await call('financeiro',{},403);
      await call('estoque',null,403);
      await call('estoque',{},403);
      await call('clientes',null,403);
      await call('compras',{},403);
    }
  }
  const before=(await call('painel')).summary;
  const customer=await call('clientes',entry);
  await call('clientes',{...entry,...customer,revision:1,active:false});
  await call('clientes',{...entry,...customer,revision:1},409);
  await request('shop/profile',{profile:{name,phone:entry.phone,addresses:[]},revision:0});
  const web=(await call('clientes')).entries.find(p=>p.email===email&&p.web);
  await call('clientes',{...web,name:'Teste atualizado'});
  assert.equal((await request('shop/profile')).profile.name,'Teste atualizado');
  const supplier=await call('fornecedores',entry),material=await call('insumos',entry);
  await call('insumos',entry,409);
  const buy={id,material_id:material.id,supplier_id:supplier.id,bought:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date()),price:'3,25',quantity:'1,5',reference:name};
  await call('compras',{...buy,quantity:'-1'},400);
  await call('compras',buy);
  await call('compras',buy,409);
  const stock=async item=>(await call('estoque')).items.find(i=>i.id===item);
  const m=await stock(material.id);
  assert.equal(Number(m.balance),1.5);
  assert.equal(Number(m.valuation),488);
  await call('estoque',{action:'mínimo',item:material.id,quantity:'2',revision:m.revision,id:randomUUID(),reason:name});
  assert.equal((await stock(material.id)).low,true);
  const after=(await call('painel')).summary;
  assert.equal(BigInt(after.month)-BigInt(before.month),488n);
  await call('fornecedores',{...entry,...supplier,revision:1,active:false});
  await call('compras',{...buy,id:randomUUID()},400);
  const product=(await pool.query("INSERT INTO ad_products(code,name,kind,width_cm,height_cm,description,status) VALUES($1,$2,'area',50,25,'Teste','active') RETURNING id",['T'+id.slice(0,8).toUpperCase(),name])).rows[0];
  // Precificação manual antes da ficha. A gravação interna não publica preço.
  const priceUrl='admin/pricing?id='+product.id;
  const first=await request(priceUrl);
  const manual={mode:'batch',produced:'10',lost:'2',material:'8',labor:'4',energy:'2',packaging:'2',overhead:'0',
    fixed:'0',tax:'0',payment:'0',commission:'0',margin:'20',price:''};
  const manualPayload={inputs:manual,revision:first.product.revision,version:0};
  const manualSaved=await request(priceUrl,manualPayload,200,'PUT');
  assert.equal(manualSaved.result.good,8);assert.equal(manualSaved.result.cost,200);assert.equal(manualSaved.result.price,250);
  await request(priceUrl,manualPayload,409,'PUT');
  const manualPanel=(await request('admin/pricing?panel=1')).rows.find(p=>p.id===product.id);
  assert.equal(manualPanel.costBasis,'manual-batch');assert.equal(manualPanel.internal,250);
  assert.equal(manualPanel.visible,null);assert.equal(manualPanel.result.margin,20);
  // Galeria sintética só no registro descartável criado acima.
  await pool.query("UPDATE ad_products SET gallery=(SELECT gallery FROM ad_products WHERE code='PD01') WHERE id=$1",[product.id]);
  const galleryUrl='admin/gallery?id='+product.id;
  const gallery=await request(galleryUrl);
  const published=await request(galleryUrl,{action:'publish',gallery:gallery.gallery,showPrice:true,price:gallery.price,revision:gallery.revision},200,'PUT');
  assert.equal(Number(published.visible_price),250);
  const internalUpdate=await request(priceUrl,{inputs:{...manual,price:'3'},revision:published.revision,version:1},200,'PUT');
  assert.equal(internalUpdate.result.price,300);
  const separated=await request(galleryUrl);
  assert.equal(Number(separated.price),300);assert.equal(Number(separated.visible_price),250);
  await request(galleryUrl,{action:'publish',gallery:separated.gallery,showPrice:true,price:'250',revision:separated.revision},409,'PUT');
  await request(galleryUrl,{action:'hide',gallery:separated.gallery,revision:separated.revision},200,'PUT');
  console.log('MOD03 OK — custo manual, histórico, revisão concorrente, preço interno separado da vitrine e publicação explícita.');
  const recipe={id:randomUUID(),action:'ficha',item:product.id,quantity:'2',version:0,revision:'0',extra:100,
    inputs:[{item:material.id,quantity:'0,5',cost:325}]};
  await call('estoque',recipe);
  await call('estoque',recipe,409);
  await call('estoque',{...recipe,version:1,id:randomUUID(),extra:150});
  assert.equal(Number((await stock(material.id)).balance),1.5);
  const url='admin/pricing?id='+product.id;
  const panel=async()=> (await request('admin/pricing?panel=1')).rows.find(p=>p.id===product.id);
  const pricing=await request(url);
  const inputs={...pricing.live.source,price:'4',fixed:'0',margin:'40',tax:'0',payment:'0',commission:'0'};
  const save=(version,status)=>request(url,{inputs,revision:pricing.product.revision,version},status,'PUT');
  assert.equal((await save(2,200)).result.cost,156.25);
  await pool.query("UPDATE ad_products SET published=true,storefront=ad_public_product(ad_products)||jsonb_build_object('price',350) WHERE id=$1",[product.id]);
  assert.equal((await panel()).alert,true);
  await call('fornecedores',{...entry,...supplier,revision:2,active:true});
  const increase=randomUUID();
  await call('compras',{...buy,id:increase,price:'12,00'});
  const updated=await panel();
  assert.equal(updated.result.cost,375);
  assert.equal(updated.result.profit,-25);
  assert.equal(updated.internal,400);
  assert.equal(updated.visible,350);
  assert.ok(updated.alert&&updated.drop>0);
  await save(3,409);
  const pending=(await call('financeiro')).entries.find(e=>e.source==='purchase'&&e.description.includes(name)&&e.amount===-1800);
  assert.equal(pending.paid_at,null);
  await call('financeiro',{action:'settle',id:pending.id,method:'pix'});
  await call('compras',{id:increase,cancel:true});
  assert.ok((await call('financeiro')).entries.some(e=>e.source==='credit'&&e.amount===1800&&e.description.includes(name)));
  assert.equal((await panel()).drop,null);
  assert.equal((await panel()).cost,156.25);
  await pool.query("UPDATE ad_products SET published=false WHERE id=$1",[product.id]);
  assert.equal((await panel()).alert,false);
  console.log('Rentabilidade OK — preço publicado, alerta de prejuízo, revisão e cancelamento.');
  const op=(...args)=>call('producao',...args);
  const job={id:randomUUID(),stage:'planned',product:product.id,planned:'2',due:'2027-02-18'};
  await op(job);
  await op({id:job.id,stage:'done',from:'planned'},409);
  await op({id:job.id,stage:'started',from:'planned'});
  await op({id:job.id,stage:'drying',from:'started'});
  await call('estoque',{...recipe,id:randomUUID(),version:2});
  const finish={id:job.id,stage:'done',from:'drying',quantity:'2',lost:'1',revision:'0',version:2,extra:150,
    inputs:[{item:material.id,quantity:'0,4'}]};
  await op(finish,400);
  finish.lossReason='Quebra';
  await op({...finish,lost:'3'},400);
  await op({...finish,inputs:[{item:material.id,quantity:'5'}]},409);
  await op(finish);
  await op(finish,409);
  const completed=(await op()).jobs.find(j=>j.id===job.id);
  assert.equal(completed.version,2);
  assert.equal(completed.report.cost.unit,280);
  assert.equal(completed.report.expected[0].quantity,'0,5');
  assert.equal(completed.report.pieces,1);
  assert.equal(Number((await stock(material.id)).balance),1.1);
  const pos=await call('pdv');
  const model=pos.products.find(p=>p.id===product.id);
  assert.equal(model.minimum,132);
  const sale={id:randomUUID(),action:'sell',payment:'pix',channel:'loja',rate:7500,received:100,total:100,
    items:[{id:model.id,quantity:1,price:400,minimum:model.minimum}]};
  await call('pdv',sale,400);
  assert.equal(Number((await stock(product.id)).balance),1);
  const failed={...job,id:randomUUID()};
  await op(failed);
  await op({id:failed.id,stage:'started',from:'planned'});
  await op({...finish,id:failed.id,from:'started',version:3,revision:'1',lost:'2'});
  const loss=(await op()).jobs.find(j=>j.id===failed.id);
  assert.equal(loss.report.cost.unit,null);
  assert.equal(loss.report.cost.total,280);
  assert.equal(Number((await stock(product.id)).balance),1);
  assert.equal(Number((await stock(material.id)).balance),0.7);
  await call('estoque',{id:randomUUID(),action:'inventário',item:material.id,quantity:'1,5',reason:name,revision:(await stock(material.id)).revision});
  console.log('Produção OK — versão planejada, secagem, perdas, custo e conclusão única.');
  const batch={id:randomUUID(),action:'produção',version:3,extra:300,item:product.id,quantity:'4',reason:name,revision:'2',inputs:[{item:material.id,quantity:'1,2'}]};
  await call('estoque',{...batch,inputs:[...batch.inputs,...batch.inputs]},400);
  assert.equal(Number((await stock(material.id)).balance),1.5);
  await call('estoque',{...batch,inputs:[{item:material.id,quantity:'2'}]},409);
  await call('estoque',{...batch,version:1},409);
  // A primeira linha é válida; a segunda falha depois de iniciada a transação.
  const emptyMaterial=await call('insumos',{...entry,name:emptyMaterialName});
  const rejected={...batch,id:randomUUID(),inputs:[{item:material.id,quantity:'0,1'},{item:emptyMaterial.id,quantity:'1'}]};
  const beforeRejected=await stock(material.id),beforeProduct=await stock(product.id);
  await call('estoque',rejected,409);
  assert.equal((await stock(material.id)).balance,beforeRejected.balance);
  assert.equal((await stock(material.id)).revision,beforeRejected.revision);
  assert.equal((await stock(product.id)).balance,beforeProduct.balance);
  assert.equal((await stock(product.id)).revision,beforeProduct.revision);
  assert.equal(Number((await pool.query('SELECT count(*) n FROM ad_stock_events WHERE operation=$1',[rejected.id])).rows[0].n),0);
  assert.equal(Number((await pool.query('SELECT count(*) n FROM ad_batch_costs WHERE operation=$1',[rejected.id])).rows[0].n),0);
  await call('estoque',{...batch,inputs:[{...batch.inputs[0],cost:0}]},409);
  await call('estoque',batch);
  const event=(await call('estoque?item='+product.id)).events[0];
  assert.equal(event.version,3);
  assert.equal(event.report.expected[0].quantity,'1');
  assert.deepEqual(event.report.cost,{total:690,unit:173});
  await call('estoque',batch,409);
  assert.equal(Number((await stock(product.id)).balance),5);
  assert.equal(Number((await stock(material.id)).balance),0.3);
  await call('compras',{id,cancel:true},409);
  assert.equal((await call('relatorios')).purchases.find(p=>p.id===id).cancelled,false);
  assert.equal(Number((await stock(material.id)).balance),0.3);
  const purchaseAfterRejection=(await pool.query("SELECT amount,paid_at,voided_at FROM ad_finance WHERE purchase=$1 AND source='purchase'",[id])).rows[0];
  assert.equal(Number(purchaseAfterRejection.amount),-488);
  assert.equal(purchaseAfterRejection.paid_at,null);assert.equal(purchaseAfterRejection.voided_at,null);
  await call('estoque',{id:randomUUID(),action:'inventário',item:material.id,quantity:'1,5',reason:name,revision:(await stock(material.id)).revision});
  await call('compras',{id,cancel:true});
  assert.equal(Number((await stock(material.id)).balance),0);
  await call('compras',{id,cancel:true},409);
  assert.equal((await call('painel')).summary.month,before.month);
  assert.equal((await call('relatorios')).purchases.find(p=>p.id===id).cancelled,true);
  assert.equal((await call('estoque?item='+product.id)).events[0].report.cost.total,690);
  const inventory={action:'inventário',item:product.id,quantity:'3',reason:name,revision:'3'};
  const results=await Promise.all([1,2].map(async()=>fetch(origin+'/api/admin/management/estoque',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
    body:JSON.stringify({...inventory,id:randomUUID()})
  }).then(r=>r.status)));
  assert.deepEqual(results.sort(),[200,409]);
  assert.equal(Number((await stock(product.id)).balance),3);
  // Lote direto com perdas: validação, custo de perda total e repetição.
  const direct={...batch,id:randomUUID(),revision:(await stock(product.id)).revision,quantity:'2',lost:'2',lossReason:'Quebra fictícia',inputs:[{item:material.id,quantity:'0,1'}],extra:100};
  await call('estoque',{...direct,lost:'3'},400);
  await call('estoque',{...direct,lossReason:''},400);
  const directBefore=await stock(product.id);
  await call('estoque',direct,409); // estoque sem insumo: rollback
  await call('estoque',{id:randomUUID(),action:'inventário',item:material.id,quantity:'1',reason:name,revision:(await stock(material.id)).revision});
  await call('estoque',direct);
  await call('estoque',direct,409);
  const directReport=(await call('estoque?item='+product.id)).events.find(e=>e.operation===direct.id).report;
  assert.equal(directReport.pieces,0);assert.equal(directReport.lost,2);
  assert.equal(directReport.cost,null); // compra cancelada: custo desconhecido, não inventado
  assert.equal(Number((await stock(product.id)).balance),Number(directBefore.balance));
  assert.equal(Number((await stock(material.id)).balance),0.9);
  console.log('MOD04 OK — lote direto, perda total, consumo único e rejeição sem saldo.');
  const bill={id:randomUUID(),action:'create',amount:'18,50',direction:'out',category:'Energia',description:name,due:'2026-01-10'};
  await call('financeiro',{...bill,amount:'-1'},400);
  await call('financeiro',bill);
  await call('financeiro',bill,409);
  await call('financeiro',{action:'due',id:bill.id,due:'2026-02-31'},400);
  await call('financeiro',{action:'due',id:bill.id,due:'2026-03-01'});
  await call('financeiro',{action:'settle',id:bill.id,method:'pix'});
  await call('financeiro',{action:'settle',id:bill.id,method:'pix'},409);
  await call('financeiro',{action:'void',id:bill.id},409);
  const paid=(await call('financeiro')).entries.find(e=>e.id===bill.id);
  assert.equal(paid.amount,-1850);
  assert.equal(paid.method,'pix');
  assert.equal(paid.due,'2026-03-01');
  if(process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted'){
    // Caixa global: executar exclusivamente no banco descartável do CI.
    assert.equal((await call('financeiro')).drawer,null);
    const open={id:drawerId,action:'open',amount:'10,00'};
    await call('financeiro',open);
    await call('financeiro',{...open,id:randomUUID()},409);
    assert.equal((await call('financeiro')).drawer.expected,1000);
    const manual=async(amount,direction,method)=>{
      const row={...bill,id:randomUUID(),amount,direction};
      await call('financeiro',row);
      if(method)await call('financeiro',{action:'settle',id:row.id,method});
      return row.id;
    };
    await manual('2,50','in','dinheiro');
    await manual('1,00','out','dinheiro');
    await manual('6,00','in','pix');
    const pendingId=await manual('4,00','in',null);
    assert.equal((await call('financeiro')).drawer.expected,1150);
    await call('financeiro',{action:'void',id:pendingId});
    await call('financeiro',{action:'settle',id:pendingId,method:'dinheiro'},409);
    const close={id:drawerId,action:'close',amount:'11,00',expected:1150};
    await call('financeiro',{...close,expected:1000,note:'Saldo antigo'},409);
    await call('financeiro',close,400);
    assert.equal((await call('financeiro')).drawer.expected,1150);
    await call('financeiro',{...close,note:'Divergência de teste'});
    assert.equal((await call('financeiro')).drawer,null);
    const closed=(await call('financeiro')).closed.find(x=>x.id===drawerId);
    assert.equal(closed.opening,1000);assert.equal(closed.expected,1150);assert.equal(closed.counted,1100);
    assert.equal(closed.note,'Divergência de teste');
    await call('financeiro',{...close,note:'Repetição'},409);
    console.log('Q02 CAIXA OK — abertura única, dinheiro vs Pix, pendência, estorno, divergência e fechamento único.');
  }
  console.log('Q02 ESTOQUE/COMPRAS OK — rollback de múltiplos insumos e cancelamento rejeitado sem efeitos financeiros.');
  console.log('Financeiro OK — permissões, compra, devolução, vencimento e baixa única.');
  console.log('Estoque OK — inventário concorrente, lote, estorno, custo e mínimo.');
  console.log('Gestão OK — permissões, clientes, revisões, compras, arredondamento, duplicidade, inativação e cancelamento.');
}finally{
  try{
    await pool.query('DELETE FROM ad_drawers WHERE id=$1',[drawerId]);
    await pool.query("DELETE FROM ad_finance WHERE source='manual' AND created_by IN (SELECT id FROM ad_users WHERE email=$1)",[email]);
    await pool.query('DELETE FROM ad_stock_events WHERE actor IN (SELECT id FROM ad_users WHERE email=$1)',[email]);
    await pool.query('DELETE FROM ad_products WHERE name=$1 AND code=$2',[name,'T'+id.slice(0,8).toUpperCase()]);
    await pool.query('DELETE FROM ad_purchases WHERE reference=$1',[name]);
    await pool.query('DELETE FROM ad_directory WHERE name=ANY($1::text[])',[[name,emptyMaterialName]]);
    await pool.query('DELETE FROM ad_users WHERE email=$1',[email]);
  }finally{await pool.end();}
}
