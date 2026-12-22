import sharp from 'sharp';
import {MAX_PRICE_CENTS} from '../../../../lib/pricing.mjs';
import {db,transaction} from '../../../../lib/server/db.mjs';
import {body,handle,json,requireUser,HttpError} from '../../../../lib/server/http.mjs';

async function access(req){
  const user=await requireUser();
  if(user.role!=='admin')throw new HttpError(403,'Acesso exclusivo do administrador.');
  const id=new URL(req.url).searchParams.get('id');
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw new HttpError(400,'Produto inválido.');
  return {id,user};
}
async function product(client,id,lock=false){
  const {rows}=await client.query(`SELECT name,code,revision,status,gallery,published,price_cents::text AS price,storefront->>'price' AS visible_price FROM ad_products WHERE id=$1`+(lock?' FOR UPDATE':''),[id]);
  if(!rows.length)throw new HttpError(404,'Produto não encontrado.');
  return rows[0];
}
export function GET(req){
  return handle(async()=>json(await product(db(),(await access(req)).id)));
}
export function POST(req){
  return handle(async()=>{
    const {id}=await access(req);
    const data=await body(req,12*1024*1024);
    if(typeof data?.image!=='string')throw new HttpError(400,'Selecione uma imagem.');
    const bytes=Buffer.from(data.image,'base64');
    if(bytes.length>8*1024*1024)throw new HttpError(413,'Limite de 8 MB por foto.');
    let content;
    try{
      const image=sharp(bytes,{limitInputPixels:32000000});
      const meta=await image.metadata();
      if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)throw Error();
      content=await image.rotate().resize(1920,1920,{fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer();
    }catch{throw new HttpError(400,'Use JPEG, PNG ou WebP estático de até 32 megapixels.');}
    const result=await db().query('INSERT INTO ad_photos(product_id,content) SELECT id,$2 FROM ad_products WHERE id=$1 RETURNING id',[id,content]);
    if(!result.rowCount)throw new HttpError(404,'Produto não encontrado.');
    return json({src:'/api/photos/'+result.rows[0].id},201);
  });
}

export function PUT(req){
  return handle(async()=>{
    const {id,user}=await access(req);
    const data=await body(req,32768);
    const {action,gallery}=data??{};
    if(!['save','publish','hide'].includes(action)||!Array.isArray(gallery)||gallery.length>12)
      throw new HttpError(400,'Galeria inválida. Máximo de 12 fotos.');
    return transaction(async c=>{
      const p=await product(c,id,true);
      if(data.revision!==p.revision)throw new HttpError(409,'O produto mudou. Recarregue antes de continuar.');
      if(action==='publish'&&(!gallery.length||p.status!=='active'))
        throw new HttpError(400,'Ative o produto e adicione uma foto para publicar.');
      const owned=await c.query('SELECT id FROM ad_photos WHERE product_id=$1',[id]);
      const allowed=new Set([...p.gallery.map(m=>m.src),...owned.rows.map(m=>'/api/photos/'+m.id)]);
      const clean=gallery.map(m=>{
        if(!allowed.delete(m?.src)||typeof m.illustrative!=='boolean'||typeof m.alt!=='string'||!m.alt.trim()||m.alt.length>180||
          typeof m.label!=='string'||!m.label.trim()||m.label.length>40)throw new HttpError(400,'Confira a descrição e o título de cada foto.');
        return {src:m.src,alt:m.alt.trim(),label:m.label.trim(),illustrative:m.illustrative};
      });
      await c.query('UPDATE ad_products SET gallery=$2,revision=revision+1 WHERE id=$1',[id,JSON.stringify(clean)]);
      if(action==='publish'){
        if(data.showPrice&&(!p.price||!Number.isSafeInteger(Number(p.price))||Number(p.price)<=0||Number(p.price)>MAX_PRICE_CENTS||p.price!==data.price))
          throw new HttpError(409,'Confira o preço atualizado antes de publicar.');
        await c.query(`UPDATE ad_products p SET storefront=ad_public_product(p) ||
          jsonb_build_object('price',CASE WHEN $2 THEN price_cents END),published=true WHERE id=$1`,[id,data.showPrice===true]);
      }
      if(action==='hide')await c.query('UPDATE ad_products SET published=false WHERE id=$1',[id]);
      // Preserva a versão pública e uploads recentes de outras abas.
      await c.query(`DELETE FROM ad_photos f USING ad_products p WHERE f.product_id=p.id AND p.id=$1
        AND (f.created_at<now()-interval '1 day' OR '/api/photos/'||f.id=ANY($2::text[]))
        AND NOT EXISTS (SELECT FROM jsonb_array_elements(p.gallery || CASE WHEN published THEN storefront->'media' ELSE '[]'::jsonb END) m
        WHERE m->>'src'='/api/photos/'||f.id)`,[id,p.gallery.map(m=>m.src)]);
      await c.query('INSERT INTO ad_audit(actor_id,event,details) VALUES($1,$2,$3)',[user.id,'gallery.'+action,{id,count:clean.length}]);
      return json(await product(c,id));
    });
  });
}
