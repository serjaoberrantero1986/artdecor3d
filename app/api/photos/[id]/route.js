import {db} from '../../../../lib/server/db.mjs';
import {handle,session,HttpError} from '../../../../lib/server/http.mjs';
export function GET(req,{params}){
  return handle(async()=>{
    const {id}=await params;
    if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw new HttpError(404,'Foto não encontrada.');
    const {rows}=await db().query(`SELECT content FROM ad_photos f JOIN ad_products p ON p.id=f.product_id
      WHERE f.id=$1 AND ($2 OR (published AND status='active' AND EXISTS
      (SELECT FROM jsonb_array_elements(storefront->'media') m WHERE m->>'src'='/api/photos/'||f.id)))`,
      [id,(await session())?.role==='admin']);
    if(!rows.length)throw new HttpError(404,'Foto não encontrada.');
    return new Response(rows[0].content,{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  });
}
