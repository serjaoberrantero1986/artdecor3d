// Compromissos derivados dos pedidos existentes, sem tabela nova nem baixa antecipada.
export async function stockLock(c){await c.query('SELECT pg_advisory_xact_lock(38008)')}
export async function availability(c,codes=null,exclude=null,readyOnly=false){
  const {rows}=await c.query(`WITH commitments AS (
    SELECT l->>'code' code,sum((l->>'quantity')::numeric) reserved
    FROM ad_orders o CROSS JOIN LATERAL jsonb_array_elements(o.items) l
    WHERE o.status=ANY($3::text[]) AND ($2::uuid IS NULL OR o.id<>$2)
      AND ($1::text[] IS NULL OR l->>'code'=ANY($1))
      AND (NOT $4::boolean OR o.status='ready' OR l->>'availability'='ready')
    GROUP BY l->>'code'
  )
  SELECT s.code,s.balance::float8 physical,coalesce(r.reserved,0)::float8 reserved,
    greatest(s.balance-coalesce(r.reserved,0),0)::float8 available,
    greatest(coalesce(r.reserved,0)-s.balance,0)::float8 shortage
  FROM ad_stock s LEFT JOIN commitments r ON r.code=s.code
  WHERE s.kind='produto' AND ($1::text[] IS NULL OR s.code=ANY($1))`,
    [codes,exclude,['confirmed','preparing','ready'],readyOnly]);
  return new Map(rows.map(r=>[r.code,r]));
}
export function canSupply(lines,balances){
  const demand=new Map();
  for(const l of lines){
    if(!Number.isSafeInteger(l.quantity)||l.quantity<=0)return false;
    const q=(demand.get(l.code)??0)+l.quantity;
    if(!Number.isSafeInteger(q))return false;
    demand.set(l.code,q);
  }
  return [...demand].every(([code,q])=>(balances.get(code)?.available??0)>=q);
}
