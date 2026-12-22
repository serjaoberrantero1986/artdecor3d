import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const guest='http://localhost:3001',admin='http://127.0.0.1:3002';
assert.equal(process.env.H00_DISPOSABLE,'yes');
const password=(await readFile(process.argv[2],'utf8')).trim();
const browser=await chromium.launch({headless:true});
const outside=[];
async function context(baseURL,viewport){
  const c=await browser.newContext({baseURL,viewport});
  await c.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==baseURL){outside.push(u.origin);return route.abort();}
    return route.continue();
  });
  return c;
}
async function status(c,path,expected,opts={}){
  const r=await c.request.fetch(path,{...opts,maxRedirects:0});
  assert.equal(r.status(),expected,path);
  return r;
}
try{
  const visitor=await context(guest,{width:1280,height:800}),p=await visitor.newPage();
  await p.goto('/',{waitUntil:'domcontentloaded'});
  await p.locator('#h00-notice').waitFor();
  await p.locator('.catalog').getByRole('heading',{name:'Placa Diamante',exact:true}).waitFor();
  assert.equal(await p.locator('a[href^="https://wa.me"],a[href^="mailto:"]').count(),0);
  assert.equal(await p.getByRole('button',{name:'Adicionar ao carrinho'}).count(),0);
  await p.goto('/produtos/pd01');
  await p.getByLabel('Largura da parede (m)',{exact:true}).fill('3');
  await p.getByLabel('Altura da parede (m)',{exact:true}).fill('2');
  await p.locator('.calc-end strong').waitFor();
  assert.match(await p.locator('.calc-end strong').innerText(),/\d+ peças/);
  await p.getByText('Ver distribuição das peças, cores e perspectiva',{exact:true}).click();
  await p.getByRole('button',{name:'Perspectiva 3D',exact:true}).click();
  await p.getByRole('button',{name:'Imagem do modelo',exact:true}).click();
  await p.goto('/studio');
  await p.locator('#studio-app[aria-busy="false"]').waitFor();
  await p.getByLabel('Nome do projeto',{exact:true}).fill('Projeto fictício H00');
  await p.getByRole('button',{name:'+ Ambiente',exact:true}).click();
  await p.getByRole('button',{name:'Ambiente 2',exact:true}).waitFor();
  await p.getByRole('button',{name:'Perspectiva 3D',exact:true}).click();
  assert.match(await p.locator('.studio-total').innerText(),/\d+ peças/);
  const me=await (await status(visitor,'/api/account/me',200)).json();
  assert.deepEqual(me,{user:null,registration:false});
  for(const path of ['/admin','/admin/studio','/api/admin/overview','/api/shop/manage','/conta','/carrinho','/pedidos','/api/cloud/projects'])await status(visitor,path,403);
  for(const [method,path] of [['POST','/api/account/register'],['POST','/api/account/login'],['POST','/api/shop/checkout'],['POST','/api/shop/add'],['POST','/api/admin/management/pdv'],['PUT','/api/cloud/projects']])await status(visitor,path,403,{method,data:{}});
  await visitor.close();
  const mobile=await context(guest,{width:390,height:844}),m=await mobile.newPage();
  await m.goto('/produtos/pd01');
  await m.getByLabel('Largura da parede (m)',{exact:true}).fill('3');
  await m.getByLabel('Altura da parede (m)',{exact:true}).fill('2');
  await m.locator('.calc-end strong').waitFor();
  await m.goto('/studio');await m.locator('#studio-app[aria-busy="false"]').waitFor();
  await m.getByRole('button',{name:'Perspectiva 3D',exact:true}).click();
  await m.locator('.studio-total').waitFor();
  await mobile.close();
  console.log('H00 GUEST: desktop/mobile catalog, calculator, Studio and no commercial writes');
  const manager=await context(admin,{width:1280,height:800});
  await status(manager,'/api/admin/products',401);
  await status(manager,'/api/account/register',403,{method:'POST',data:{}});
  await status(manager,'/api/account/login',403,{method:'POST',headers:{origin:guest},data:{}});
  const login=await status(manager,'/api/account/login',200,{method:'POST',headers:{origin:admin},data:{email:'admin-h00@example.invalid',password}});
  assert.equal((await login.json()).user.role,'admin');
  const cookie=(await manager.cookies()).find(x=>x.name==='artdecor_session');
  assert.ok(cookie);
  const guestAgain=await context(guest,{width:390,height:844});
  await status(guestAgain,'/api/admin/products',403,{headers:{cookie:cookie.name+'='+cookie.value}});
  assert.deepEqual(await (await status(guestAgain,'/api/account/me',200,{headers:{cookie:cookie.name+'='+cookie.value}})).json(),{user:null,registration:false});
  await guestAgain.close();
  const a=await manager.newPage();await a.goto('/admin');
  await a.getByRole('heading',{name:'Produtos',exact:true}).waitFor();
  for(const path of ['/api/admin/products','/api/admin/overview','/api/admin/management/painel','/api/admin/management/estoque','/api/admin/management/pdv','/api/admin/management/financeiro','/api/admin/management/producao'])await status(manager,path,200);
  for(const [method,path] of [['PUT','/api/admin/products'],['POST','/api/admin/management/pdv'],['POST','/api/admin/management/estoque'],['POST','/api/admin/management/financeiro'],['POST','/api/shop/checkout'],['POST','/api/shop/manage']])await status(manager,path,403,{method,headers:{origin:admin},data:{}});
  await status(manager,'/api/account/logout',200,{method:'POST',headers:{origin:admin},data:{}});
  await status(manager,'/api/admin/products',401);
  await manager.close();
  assert.deepEqual(outside,[]);
  console.log('H00 ADMIN: distinct session, authenticated read-only management, guest isolation, logout; zero external browser requests');
}finally{await browser.close();}
