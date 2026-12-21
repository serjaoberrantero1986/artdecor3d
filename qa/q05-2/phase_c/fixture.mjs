// Synthetic user/project survives dump/restore; only localhost app, no external endpoint.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assertLocal} from '../../../scripts/dev-db.mjs';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
assert.equal(process.env.GITHUB_REF,'refs/heads/test/q05-2-laboratorio-v0.8.6');
assertLocal(process.env.DATABASE_URL);
const [mode,file]=process.argv.slice(2);
assert.ok(['seed','verify'].includes(mode));
const password=(await readFile(file,'utf8')).trim();
assert.match(password,/^[a-f0-9]{64}$/);
const origin='http://localhost:3000';
assert.equal(process.env.APP_ORIGIN,origin);
const email='q052-recovery@example.invalid';
const project={id:'q052-recovery',name:'Projeto sintético Q052',rooms:[{id:'r',name:'Sala',surfaces:[{id:'s',name:'Parede',code:'PD01',width:'3',height:'2',deduction:'0',reserve:10,mode:'direct',openings:[],color:'#f5f2eb'}]}]};
async function call(path,status,{method='GET',data,cookie}={}){
  const r=await fetch(origin+path,{method,redirect:'error',headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
  assert.equal(r.status,status,path);
  return {body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
if(mode==='seed'){
  assert.equal(process.env.ALLOW_REGISTRATION,'true');
  const a=await call('/api/account/register',201,{method:'POST',data:{email,name:'Cliente fictício Q052',password}});
  assert.equal(a.body.user.role,'customer');assert.ok(a.cookie);
  const p=await call('/api/cloud/projects',200,{method:'PUT',cookie:a.cookie,data:{project,revision:0}});
  assert.equal(p.body.revision,1);
  await call('/api/account/logout',200,{method:'POST',cookie:a.cookie,data:{}});
  console.log('Q052-C FIXTURE: customer and project created before backup');
}else{
  assert.equal(process.env.ALLOW_REGISTRATION,'false');
  const me=await call('/api/account/me',200);
  assert.equal(me.body.registration,false);assert.equal(me.body.user,null);
  const a=await call('/api/account/login',200,{method:'POST',data:{email,password}});
  assert.equal(a.body.user.role,'customer');assert.ok(a.cookie);
  await call('/api/cloud/projects?id='+project.id,200,{cookie:a.cookie});
  const list=await call('/api/cloud/projects',200,{cookie:a.cookie});
  assert.ok(list.body.projects.some(p=>p.id===project.id||p.project?.id===project.id||p.project_id===project.id));
  await call('/api/admin/overview',403,{cookie:a.cookie});
  await call('/api/account/logout',200,{method:'POST',cookie:a.cookie,data:{}});
  await call('/api/cloud/projects',401,{cookie:a.cookie});
  console.log('Q052-C APP: restored customer login, project, authorization, logout and registration-disabled flag OK');
}
