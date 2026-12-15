CREATE TABLE ad_production (
 id uuid PRIMARY KEY,
 product uuid NOT NULL REFERENCES ad_products(id) ON DELETE CASCADE,
 version integer,
 FOREIGN KEY(product,version) REFERENCES ad_recipes(product,version),
 sale uuid REFERENCES ad_orders,
 planned integer NOT NULL CHECK(planned BETWEEN 1 AND 9999999),
 due date NOT NULL,
 stage text NOT NULL CHECK(stage IN ('planned','started','drying','done','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(),
 history jsonb NOT NULL,
 operation uuid UNIQUE REFERENCES ad_batch_costs(operation),
 CHECK ((stage='done')=(operation IS NOT NULL))
);
CREATE INDEX ad_production_due ON ad_production(stage,due);
CREATE INDEX ad_production_sale ON ad_production(sale,product);
