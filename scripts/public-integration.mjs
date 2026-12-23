import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {chromium} from 'playwright';
import {assertLocal,ownerPool} from './dev-db.mjs';
import {hashPassword} from '../lib/server/security.mjs';
assertLocal(process.env.DATABASE_URL);
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
assert.equal(process.env.APP_ORIGIN,'http://localhost:3000');
assert.equal(process.env.ALLOW_REGISTRATION,'false');
assert.equal(process.env.ALLOW_CHECKOUT,'false');
const origin=process.env.APP_ORIGIN;
const owner=ownerPool();
const email='studio-ci@example.invalid',password=randomBytes(32).toString('hex');
try{
  assert.equal((await owner.query('SELECT count(*)::int n FROM ad_users')).rows[0].n,0);
  await owner.query("INSERT INTO ad_users(id,email,name,password_hash,role) VALUES($1,$2,'Administrador fictício',$3,'admin')",[randomUUID(),email,await hashPassword(password)]);
  await owner.query("UPDATE ad_products SET price_cents=1000,storefront=jsonb_set(storefront,'{price}','1000'::jsonb) WHERE published AND status='active'");
  const browser=await chromium.launch({headless:true});
  try{
    for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
      const context=await browser.newContext({baseURL:origin,viewport});
      // Do not contact WhatsApp or any other outside service.
      await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      const page=await context.newPage();
      await page.goto('/');
      await page.locator('.catalog .product-card').first().waitFor();
      await page.getByText('Compras online em preparação.',{exact:true}).first().waitFor();
      assert.equal(await page.getByRole('button',{name:'Adicionar ao carrinho',exact:true}).count(),0);
      await page.getByRole('link',{name:'Simular meu ambiente',exact:true}).click();
      await page.waitForURL('**/studio');
      await page.locator('#studio-app[aria-busy="false"]').waitFor();
      await page.getByLabel('Nome do projeto',{exact:true}).fill('Projeto fictício');
      await page.getByRole('button',{name:'+ Ambiente',exact:true}).click();
      await page.getByRole('button',{name:'Ambiente 2',exact:true}).waitFor();
      await page.getByRole('button',{name:'Perspectiva 3D',exact:true}).click();
      assert.match(await page.locator('.studio-total').innerText(),/\d+ peças/);
      assert.match(await page.locator('.studio-total').innerText(),/R\$/);
      assert.equal(await page.locator('.cloud-panel').count(),0);
      await page.emulateMedia({media:'print'});
      assert.equal(await page.locator('.studio-print').isVisible(),true);
      await page.emulateMedia({media:'screen'});
      await page.goto('/produtos/pd01');
      await page.getByLabel('Largura da parede (m)',{exact:true}).fill('3');
      await page.getByLabel('Altura da parede (m)',{exact:true}).fill('2');
      await page.locator('.calc-end strong').waitFor();
      assert.match(await page.locator('.calc-end strong').innerText(),/\d+ peças/);
      assert.equal(await page.getByRole('button',{name:'Adicionar ao carrinho',exact:true}).count(),0);
      await page.goto('/carrinho');
      await page.getByText('Compras online em preparação. Nenhum pedido pode ser finalizado nesta etapa.',{exact:true}).waitFor();
      assert.equal((await context.request.get('/api/admin/overview')).status(),401);
      const me=await (await context.request.get('/api/account/me')).json();
      assert.equal(me.registration,false);assert.equal(me.checkout,false);assert.equal(me.user,null);
      const opts={headers:{origin},data:{}};
      for(const action of ['add','cart','profile','checkout'])assert.equal((await context.request.post('/api/shop/'+action,opts)).status(),403);
      assert.equal((await context.request.post('/api/account/register',{headers:{origin},data:{email:'new@example.invalid',password,name:'Teste'}})).status(),403);
      const login=await context.request.post('/api/account/login',{headers:{origin},data:{email,password}});
      assert.equal(login.status(),200);assert.equal((await login.json()).user.role,'admin');
      assert.equal((await context.request.post('/api/shop/checkout',opts)).status(),403);
      assert.equal((await context.request.post('/api/shop/add',opts)).status(),403);
      assert.equal((await context.request.post('/api/admin/management/financeiro',{headers:{origin},data:{action:'order_receive',id:randomUUID(),order:randomUUID(),amount:'1',method:'pix'}})).status(),403);
      assert.equal((await context.request.post('/api/admin/management/pdv',{headers:{origin},data:{action:'sell',id:randomUUID()}})).status(),403);
      await page.goto('/studio');
      await page.locator('#studio-app[aria-busy="false"]').waitFor();
      assert.equal(await page.locator('.cloud-panel').count(),0);
      await page.goto('/admin/studio');
      await page.locator('#studio-app .cloud-panel').waitFor();
      assert.equal((await context.request.get('/api/admin/overview')).status(),200);
      assert.equal((await context.request.post('/api/account/logout',opts)).status(),200);
      assert.equal((await context.request.get('/api/admin/overview')).status(),401);
      await context.close();
      console.log('MOD02 OK: '+viewport.width+'px, catálogo, Studio público, estimativa, impressão, calculadora, bloqueio comercial, administração preservada');
    }
  }finally{await browser.close();}
  const counts=(await owner.query('SELECT (SELECT count(*) FROM ad_orders)::int orders,(SELECT count(*) FROM ad_pos_sales)::int sales,(SELECT count(*) FROM ad_projects)::int projects,(SELECT count(*) FROM ad_customers)::int customers')).rows[0];
  assert.deepEqual(counts,{orders:0,sales:0,projects:0,customers:0});
  assert.equal((await owner.query('SELECT (SELECT count(*) FROM ad_order_accounts)+(SELECT count(*) FROM ad_order_receipts) AS n')).rows[0].n,'0');
  console.log('MOD02 OK: nenhuma operação comercial ou projeto persistido');
}finally{await owner.end();}
