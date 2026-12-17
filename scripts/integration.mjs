// Exclusivamente contra aplicação LOCAL e banco de desenvolvimento. Limpa as contas de teste ao final.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
const sha256=v=>createHash('sha256').update(v).digest('hex');
import {ownerPool,assertLocal} from './dev-db.mjs';
assertLocal(process.env.DATABASE_URL);if(process.env.APP_ORIGIN!=='http://localhost:3000'||process.env.ALLOW_REGISTRATION!=='true')throw Error('Ative cadastro somente no ambiente local de teste.');
const base=process.env.APP_ORIGIN;const password='ArtDecor-teste-'+randomUUID();const tag=randomUUID();const emails=[`teste-a-${tag}@example.invalid`,`teste-b-${tag}@example.invalid`];const pool=ownerPool();
async function call(path,{method='GET',data,cookie,origin=base}={}){const res=await fetch(base+path,{method,headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0],headers:res.headers};}
const expect=(r,s)=>{assert.equal(r.status,s,JSON.stringify(r.data));return r;};
const project={id:'integration-project',name:'Teste',rooms:[{id:'r',name:'Sala',surfaces:[{id:'s',name:'Parede',code:'PD01',width:'3',height:'2',deduction:'0',reserve:10,mode:'direct',openings:[],color:'#f5f2eb'}]}]};
try{expect(await call('/api/cloud/projects'),401);expect(await call('/api/account/register',{method:'POST',origin:'https://example.invalid',data:{email:emails[0],name:'Teste A',password}}),403);const a=expect(await call('/api/account/register',{method:'POST',data:{email:emails[0],name:'Teste A',password,role:'admin'}}),201);assert.equal(a.data.user.role,'customer');const b=expect(await call('/api/account/register',{method:'POST',data:{email:emails[1],name:'Teste B',password}}),201);assert.ok(a.cookie&&b.cookie);assert.match(a.headers.get('set-cookie'),/HttpOnly/i);assert.match(a.headers.get('set-cookie'),/SameSite=Lax/i);assert.match(a.headers.get('cache-control'),/no-store/i);expect(await call('/api/admin/overview',{cookie:a.cookie}),403);const saved=expect(await call('/api/cloud/projects',{method:'PUT',cookie:a.cookie,data:{project,revision:0}}),200);assert.equal(saved.data.revision,1);expect(await call('/api/cloud/projects?id='+project.id,{cookie:b.cookie}),404);assert.equal(expect(await call('/api/cloud/projects',{cookie:b.cookie}),200).data.projects.length,0);expect(await call('/api/cloud/projects',{method:'PUT',cookie:a.cookie,data:{project,revision:0}}),409);expect(await call('/api/cloud/projects',{method:'PUT',cookie:a.cookie,data:{project:{...project,name:'Novo'},revision:1}}),200);expect(await call('/api/cloud/projects',{method:'DELETE',cookie:b.cookie,data:{id:project.id,revision:2}}),409);expect(await call('/api/cloud/quote',{method:'PUT',cookie:a.cookie,data:{quote:{PD01:9},revision:0}}),200);assert.deepEqual(expect(await call('/api/cloud/quote',{cookie:b.cookie}),200).data.quote,{});expect(await call('/api/cloud/quote',{method:'PUT',cookie:a.cookie,data:{quote:{PD01:10},revision:0}}),409);await pool.query("UPDATE ad_users SET role='staff' WHERE email=$1",[emails[0]]);const staff=expect(await call('/api/admin/overview',{cookie:a.cookie}),200);assert.equal(staff.data.users,undefined);await pool.query("UPDATE ad_users SET role='admin' WHERE email=$1",[emails[0]]);assert.ok(Array.isArray(expect(await call('/api/admin/overview',{cookie:a.cookie}),200).data.users));expect(await call('/api/account/logout',{method:'POST',cookie:a.cookie,data:{}}),200);expect(await call('/api/cloud/projects',{cookie:a.cookie}),401);expect(await call('/api/account/login',{method:'POST',data:{email:emails[0],password:'senha-errada-12345'}}),401);const login=expect(await call('/api/account/login',{method:'POST',data:{email:emails[0],password}}),200);expect(await call('/api/cloud/projects?id='+project.id,{cookie:login.cookie}),200);
if(process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted'){
  // Requisições sem efeitos de cadastro; banco e servidor descartáveis do CI.
  for(const [content,raw,status] of [['text/plain','{}',415],['application/json','{',400],['application/json',JSON.stringify({pad:'x'.repeat(9000)}),413]]){
    const r=await fetch(base+'/api/account/register',{method:'POST',headers:{Origin:base,'Content-Type':content},body:raw});
    assert.equal(r.status,status);assert.match(r.headers.get('cache-control'),/no-store/i);
  }
  const noOrigin=await fetch(base+'/api/account/logout',{method:'POST',headers:{Cookie:login.cookie}});
  assert.equal(noOrigin.status,403);
  expect(await call('/api/account/me',{cookie:login.cookie}),200);
  const token=login.cookie.split('=')[1];
  assert.equal((await pool.query("UPDATE ad_sessions SET expires_at=now()-interval '1 minute' WHERE token_hash=$1",[sha256(token)])).rowCount,1);
  assert.equal(expect(await call('/api/account/me',{cookie:login.cookie}),200).data.user,null);
  expect(await call('/api/cloud/projects',{cookie:login.cookie}),401);
  const key='email:'+sha256(emails[0]);
  await pool.query("INSERT INTO ad_auth_limits(key,count,until_at) VALUES($1,8,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET count=8,until_at=excluded.until_at",[key]);
  try{expect(await call('/api/account/login',{method:'POST',data:{email:emails[0],password}}),429);}
  finally{await pool.query('DELETE FROM ad_auth_limits WHERE key=$1',[key]);}
  console.log('Q02 SEGURANÇA OK — corpo inválido, limite, origem, expiração e rate limit.');
}
console.log('Integração: cadastro, login, logout, origem, isolamento, revisões e permissões aprovados.');}finally{await pool.query('DELETE FROM ad_users WHERE email=ANY($1::text[])',[emails]).catch(()=>{});await pool.end();}
