CREATE TABLE ad_stock_events (
  operation uuid NOT NULL,
  item uuid NOT NULL,
  action text NOT NULL CHECK(action IN ('compra','estorno','inventário','mínimo','produção','consumo','pedido')),
  delta numeric(16,3) NOT NULL,
  balance numeric(16,3) NOT NULL CHECK(balance>=0),
  minimum numeric(16,3) CHECK(minimum>=0),
  reason text NOT NULL,
  actor uuid NOT NULL,
  responsible text NOT NULL,
  happened timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(operation,item,action)
);
CREATE INDEX ad_stock_item ON ad_stock_events(item,happened DESC);
CREATE INDEX ad_stock_date ON ad_stock_events(happened DESC);

CREATE VIEW ad_stock AS
WITH catalog AS (
 SELECT id, name, unit, active, 'insumo' AS kind, '' AS code,
   (SELECT unit_cents FROM ad_purchases WHERE material_id=d.id AND cancelled_at IS NULL
    ORDER BY bought DESC,created_at DESC LIMIT 1) AS cost
 FROM ad_directory d WHERE kind='insumos'
 UNION ALL
 SELECT id,name,'un',status='active','produto',code,
   (SELECT (result->>'cost')::numeric FROM ad_pricing WHERE product_id=p.id ORDER BY version DESC LIMIT 1)
 FROM ad_products p
), totals AS (
 SELECT item,sum(delta) AS balance,count(*) AS revision,
   count(*) FILTER (WHERE action<>'mínimo')>0 AS tracked,
   (array_agg(minimum ORDER BY happened DESC) FILTER (WHERE action='mínimo'))[1] AS minimum
 FROM ad_stock_events GROUP BY item
)
SELECT c.*,coalesce(balance,0) AS balance,coalesce(revision,0) AS revision,
 coalesce(tracked,false) AS tracked,minimum,round(cost*coalesce(balance,0)) AS valuation,
 coalesce(active AND balance<=minimum,false) AS low
FROM catalog c LEFT JOIN totals t ON c.id=t.item;
