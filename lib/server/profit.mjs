import {lotMillis} from '../recipe.mjs';
import {calculatePrice} from '../pricing.mjs';

export async function profitability(c,id=null){
  const {rows}=await c.query(`SELECT p.id,p.code,p.name,p.price_cents AS internal,
    CASE WHEN p.published THEN p.storefront->>'price' END AS visible,
    a.inputs,a.result,r.version,r.pieces,r.extra,materials.lines
    FROM ad_products p
    LEFT JOIN LATERAL (SELECT inputs,result FROM ad_pricing WHERE product_id=p.id ORDER BY version DESC LIMIT 1) a ON true
    LEFT JOIN LATERAL (SELECT * FROM ad_recipes WHERE product=p.id ORDER BY version DESC LIMIT 1) r ON true
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(l || jsonb_build_object('cost',b.cost,'previous',b.previous,'changed',b.changed,
        'active',d.active,'name',coalesce(d.name,l->>'name'))) lines
      FROM jsonb_array_elements(r.inputs) l
      LEFT JOIN ad_directory d ON d.id=(l->>'item')::uuid
      LEFT JOIN LATERAL (
        SELECT (array_agg(unit_cents ORDER BY bought DESC,created_at DESC))[1] cost,
          (array_agg(unit_cents ORDER BY bought DESC,created_at DESC))[2] previous,
          (array_agg(created_at ORDER BY bought DESC,created_at DESC))[1] changed
        FROM (SELECT bought,created_at,unit_cents FROM ad_purchases WHERE material_id=d.id
          AND cancelled_at IS NULL ORDER BY bought DESC,created_at DESC LIMIT 2) prices
      ) b ON true
    ) materials ON true
    WHERE ($1::uuid IS NULL OR p.id=$1) ORDER BY p.code`,[id]);
  return rows.map(evaluate);
}

// Custos manuais são estimativas históricas: não simulam atualização de insumos.
function manual(row,p){
  if(!['unit','batch'].includes(p.inputs?.mode))return {...row,issue:'Sem ficha técnica ou precificação manual'};
  const base={...row,costBasis:p.inputs.mode==='unit'?'manual-unit':'manual-batch'};
  try{
    const saved=calculatePrice(p.inputs);
    const price=row.visible??row.internal;
    if(!price)return {...base,cost:saved.cost,issue:'Defina o preço de venda'};
    const result=calculatePrice({...p.inputs,price:(price/100).toFixed(2)});
    return {...base,cost:result.cost,result,alert:result.price<result.suggested,
      target:Number(p.inputs.margin.replace(',','.')),savedMargin:saved.margin,drop:null};
  }catch{return {...base,issue:'Revise os valores da precificação manual'};}
}

export function evaluate(p){
  const amount=v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
  const internal=amount(p.internal),visible=amount(p.visible);
  const row={id:p.id,code:p.code,name:p.name,internal,visible,alert:false};
  if(!p.version)return manual(row,p);
  if(!Array.isArray(p.lines)||!p.lines.length)return {...row,issue:'Confira os insumos da ficha'};
  const missing=p.lines.filter(l=>!l.active||l.cost==null);
  if(missing.length)return {...row,issue:'Insumo inativo ou sem compra: '+missing.map(l=>l.name).join(', ')};
  const millis=lotMillis(p.lines,Number(p.extra),p.pieces);
  if(!millis||millis==='0')return {...row,issue:'Confira o custo da ficha'};
  const source={mode:'recipe',produced:String(p.pieces),millis,recipeVersion:String(p.version)};
  const base={...row,source,costBasis:'recipe',cost:Number(millis)/1000/p.pieces,extra:Number(p.extra)};
  if(!p.inputs||!(visible||internal))return {...base,issue:'Defina taxas e margem'};
  const price=((visible||internal)/100).toFixed(2);
  try{
    const config={...p.inputs,...source,price};
    const result=calculatePrice(config);
    const last=p.lines.reduce((a,l)=>l.changed>a.changed?l:a);
    let before=null;
    if(last.previous!=null&&last.previous>0){
      const prior=p.lines.map(l=>l===last?{...l,cost:l.previous}:l);
      const total=lotMillis(prior,Number(p.extra),p.pieces);
      if(total)before=calculatePrice({...config,millis:total}).margin;
    }
    const falling=before!=null&&before>result.margin+1e-8;
    const alert=result.price<result.suggested||falling||result.margin<p.result.margin-1e-8;
    return {...base,result,alert,target:Number(p.inputs.margin.replace(',','.')),
      savedMargin:p.result.margin,drop:falling?before-result.margin:null,material:last.name};
  }catch{return {...base,issue:'Revise os valores da precificação'};}
}
