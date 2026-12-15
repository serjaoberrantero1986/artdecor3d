import { db, transaction } from '../../../../lib/server/db.mjs';
import { body, handle, HttpError, json, requireUser } from '../../../../lib/server/http.mjs';

async function admin(){
  const user=await requireUser();
  if(user.role!=='admin') throw new HttpError(403,'Acesso exclusivo do administrador.');
  return user;
}
const fields=['name','category','material','application','description','kind','width_cm','height_cm','thickness_cm','weight_grams','availability','featured','status'];
const columns='id,code,revision,published,'+fields.join(',');
export function GET(){
  return handle(async()=>{
    await admin();
    return json({products:(await db().query('SELECT '+columns+' FROM ad_products ORDER BY code')).rows});
  });
}

function validate(p){
  const invalid=message=>{throw new HttpError(400,message);};
  for(const [key,max] of Object.entries({code:24,name:100,category:60,material:60,application:100,description:2000})){
    if(typeof p?.[key]!=='string'||p[key].includes('\0')) invalid('Texto inválido.');
    p[key]=p[key].trim();
    if(p[key].length>max||(!p[key]&&['name','category','material'].includes(key))) invalid('Confira os campos obrigatórios.');
  }
  p.code=p.code.toUpperCase();
  if(!/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(p.code)) invalid('Código inválido.');
  if(!['area','linear'].includes(p.kind)||!['draft','active','inactive'].includes(p.status)||
     !['ready','order','unspecified'].includes(p.availability)||typeof p.featured!=='boolean') invalid('Opção inválida.');
  for(const key of ['width_cm','height_cm','thickness_cm','weight_grams']){
    if(['thickness_cm','weight_grams'].includes(key)&&(p[key]===''||p[key]===null)){p[key]=null;continue;}
    const format=key==='weight_grams'?/^\d{1,9}$/:/^\d{1,6}(\.\d{1,2})?$/;
    if(!['string','number'].includes(typeof p[key])||!format.test(String(p[key]))||Number(p[key])<=0) invalid('Confira as medidas e o peso.');
  }
  if(p.id!==undefined&&(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(p.id)||!Number.isInteger(p.revision)||p.revision<1)) invalid('Revisão inválida.');
}

export function PUT(req){
  return handle(async()=>{
    const user=await admin();
    const p=await body(req,32768);
    validate(p);
    const values=fields.map(key=>p[key]);
    const params=fields.map((_,i)=>'$'+(i+1)).join(',');
    const code='$'+(fields.length+1);
    const result=await transaction(async c=>{
      const {rows}=p.id
        ? await c.query(`UPDATE ad_products SET (${fields})=(${params}),revision=revision+1,published=published AND $${fields.indexOf('status')+1}='active'
          WHERE code=${code} AND id=$${fields.length+2} AND revision=$${fields.length+3} RETURNING ${columns}`,[...values,p.code,p.id,p.revision])
        : await c.query(`INSERT INTO ad_products (${fields},code) VALUES (${params},${code})
          ON CONFLICT(code) DO NOTHING RETURNING ${columns}`,[...values,p.code]);
      if(!rows.length) throw new HttpError(409,p.id?'Produto alterado em outra sessão. Recarregue a página.':'Código já cadastrado. Escolha outro.');
      await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[user.id,p.id?'product.updated':'product.created',rows[0]]);
      return rows[0];
    });
    return json({product:result},p.id?200:201);
  });
}
