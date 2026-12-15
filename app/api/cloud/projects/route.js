import {db,transaction} from '../../../../lib/server/db.mjs';
import {body,json,handle,requireUser,HttpError} from '../../../../lib/server/http.mjs';
import {cleanProject,validProject,validRevision,validId} from '../../../../lib/server/validation.mjs';
import {products as originals} from '../../../../lib/catalog.mjs';

// Projetos anteriores ao catálogo dinâmico usavam as medidas fixas da v0.4.
function attachModels(project,models){
  for(const room of project.rooms)for(const surface of room.surfaces){
    const model=models.get(surface.code);
    if(model&&!surface.model){
      const {id,name,width,height,type}=model;
      surface.model={id,name,width,height,type};
    }
  }
  return project;
}
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req){return handle(async()=>{const u=await requireUser(),id=new URL(req.url).searchParams.get('id');if(id!==null){if(!validId(id))throw new HttpError(400,'Identificador inválido.');const {rows}=await db().query('SELECT data,revision,updated_at FROM ad_projects WHERE owner_id=$1 AND project_id=$2',[u.id,id]);if(!rows[0])throw new HttpError(404,'Projeto não encontrado.');return json({project:attachModels(rows[0].data,new Map(originals.map(p=>[p.id,p]))),revision:rows[0].revision,updatedAt:rows[0].updated_at});}const {rows}=await db().query("SELECT project_id AS id, data->>'name' AS name,revision,updated_at AS \"updatedAt\" FROM ad_projects WHERE owner_id=$1 ORDER BY updated_at DESC",[u.id]);return json({projects:rows});});}
export async function PUT(req){return handle(async()=>{const u=await requireUser(),v=await body(req);const models=new Map((await db().query("SELECT code,storefront FROM ad_products WHERE published AND status='active'")).rows.map(p=>[p.code,p.storefront]));
const allowed=new Set(models.keys());if(!validProject(v?.project,allowed)||!validRevision(v?.revision))throw new HttpError(400,'Projeto ou revisão inválidos.');for(const r of v.project.rooms)for(const s of r.surfaces){
  const live=models.get(s.code);
  if(s.model&&['width','height','type'].some(k=>s.model[k]!==live[k]))throw new HttpError(409,'As medidas mudaram. Atualize o catálogo e confira o projeto.');
}
const p=attachModels(cleanProject(v.project,allowed),models);const row=await transaction(async c=>{await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text,0))',[u.id]);if(v.revision===0){const count=await c.query('SELECT count(*)::int AS n FROM ad_projects WHERE owner_id=$1',[u.id]);if(count.rows[0].n>=100)throw new HttpError(409,'Limite de 100 projetos na conta.');const {rows}=await c.query('INSERT INTO ad_projects(owner_id,project_id,data) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING revision,updated_at',[u.id,p.id,JSON.stringify(p)]);return rows[0];}const {rows}=await c.query('UPDATE ad_projects SET data=$3::jsonb,revision=revision+1,updated_at=now() WHERE owner_id=$1 AND project_id=$2 AND revision=$4 RETURNING revision,updated_at',[u.id,p.id,JSON.stringify(p),v.revision]);return rows[0];});if(!row)throw new HttpError(409,'O projeto foi alterado ou excluído. Atualize a lista e confira a versão da conta antes de abrir.');return json({revision:row.revision,updatedAt:row.updated_at});});}
export async function DELETE(req){return handle(async()=>{const u=await requireUser(),v=await body(req,8192);if(!validId(v?.id)||!validRevision(v?.revision)||v.revision===0)throw new HttpError(400,'Dados inválidos.');const r=await db().query('DELETE FROM ad_projects WHERE owner_id=$1 AND project_id=$2 AND revision=$3',[u.id,v.id,v.revision]);if(!r.rowCount)throw new HttpError(409,'Projeto alterado ou inexistente. Atualize a lista.');return json({ok:true});});}
