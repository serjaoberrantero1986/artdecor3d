// Loopback-only demonstration gateway, not an external access solution.
import assert from 'node:assert/strict';
import http from 'node:http';
export const guestHost='localhost:3001', adminHost='127.0.0.1:3002';
const adminOrigin='http://'+adminHost;
export function classify(role,method,target,host,origin){
  if(!['guest','admin'].includes(role)||host!==(role==='guest'?guestHost:adminHost))return 'deny';
  if(typeof target!=='string'||!target.startsWith('/')||target.startsWith('//')||target.length>2048)return 'deny';
  const path=target.split('?')[0];
  if(!/^\/[A-Za-z0-9_./-]*$/.test(path)||path.includes('//')||path.split('/').some(v=>v==='.'||v==='..'))return 'deny';
  if(role==='admin'&&method==='POST'&&['/api/account/login','/api/account/logout'].includes(path)&&target===path&&origin===adminOrigin)return 'auth';
  if(method!=='GET'&&method!=='HEAD')return 'deny';
  if(path==='/api/account/me')return role==='guest'?'anonymous':'forward';
  if(path==='/api/shop/basket')return 'basket';
  if(path==='/'||path==='/studio'||/^\/produtos\/[a-z0-9_-]+$/.test(path)||/^\/images\/[A-Za-z0-9_./-]+\.(?:png|webp|jpe?g|svg|ico)$/i.test(path)||/^\/_next\/static\/[A-Za-z0-9_./-]+$/.test(path))return 'forward';
  if(role==='admin'&&(path==='/conta'||path==='/admin'||/^\/admin\/[a-z]+(?:\/[a-z]+)?$/.test(path)||/^\/api\/admin\/(?:overview|products|pricing|gallery|management\/[a-z]+)$/.test(path)||path==='/api/shop/manage'||/^\/api\/photos\/[a-f0-9-]{36}$/.test(path)))return 'forward';
  return 'deny';
}
const security={'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow, noarchive','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; object-src 'none'; form-action 'self'; base-uri 'none'"};
function json(res,status,data){res.writeHead(status,{...security,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
function gateway(role,port){
  return http.createServer(async(req,res)=>{
    const action=classify(role,req.method,req.url,req.headers.host,req.headers.origin);
    if(action==='deny')return json(res,403,{error:'Operação indisponível na demonstração H00.'});
    if(action==='anonymous')return json(res,200,{user:null,registration:false});
    if(action==='basket')return json(res,200,{items:[],total:0,revision:0});
    const headers={host:'127.0.0.1:3000',accept:req.headers.accept||'*/*'};
    if(role==='admin'&&req.headers.cookie)headers.cookie=req.headers.cookie;
    let body;
    if(action==='auth'){
      if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(res,415,{error:'JSON obrigatório'});
      const chunks=[];let len=0;
      try{for await(const chunk of req){len+=chunk.length;if(len>8192){json(res,413,{error:'Limite excedido'});return;}chunks.push(chunk);}}catch{return json(res,400,{error:'Requisição inválida'});}
      body=Buffer.concat(chunks);
      headers.origin=adminOrigin;headers['content-type']='application/json';headers['content-length']=body.length;
    }
    const upstream=http.request({hostname:'127.0.0.1',port:3000,path:req.url,method:req.method,headers,timeout:30000},r=>{
      if(r.statusCode>=300&&r.statusCode<400){r.resume();return json(res,403,{error:'Redirecionamento não permitido'});}
      const out={...security,'content-type':r.headers['content-type']||'application/octet-stream'};
      if(action==='auth'&&r.headers['set-cookie'])out['set-cookie']=r.headers['set-cookie'];
      res.writeHead(r.statusCode,out);r.pipe(res);
    });
    upstream.on('timeout',()=>upstream.destroy());
    upstream.on('error',()=>{if(!res.headersSent)json(res,502,{error:'Demonstração indisponível'});else res.destroy();});
    upstream.end(body);
  }).listen(port,'127.0.0.1');
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
  assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
  assert.equal(process.env.GITHUB_EVENT_NAME,'push');assert.equal(process.env.GITHUB_REF,'refs/heads/test/q05-2-laboratorio-v0.8.6');
  assert.equal(process.env.H00_DISPOSABLE,'yes');
  gateway('guest',3001);gateway('admin',3002);
  console.log('H00 GATEWAY: guest and admin on separate loopback ports; writes denied except admin session');
}
