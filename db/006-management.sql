CREATE TABLE ad_directory (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK(kind IN ('clientes','fornecedores','insumos')),
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 120),
 email text NOT NULL DEFAULT '',
 phone text NOT NULL DEFAULT '',
 city text NOT NULL DEFAULT '',
 category text NOT NULL DEFAULT '',
 unit text NOT NULL DEFAULT '',
 notes text NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true,
 revision integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX ad_material_name ON ad_directory(lower(name),unit) WHERE kind='insumos';
CREATE INDEX ad_directory_kind ON ad_directory(kind,active);
CREATE TABLE ad_purchases (
 id uuid PRIMARY KEY,
 supplier_id uuid NOT NULL REFERENCES ad_directory,
 material_id uuid NOT NULL REFERENCES ad_directory,
 supplier text NOT NULL,
 material text NOT NULL,
 unit text NOT NULL,
 bought date NOT NULL,
 quantity numeric(10,3) NOT NULL CHECK(quantity>0),
 unit_cents integer NOT NULL CHECK(unit_cents>0),
 total_cents bigint GENERATED ALWAYS AS (round(quantity*unit_cents)::bigint) STORED CHECK(total_cents>0),
 reference text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 cancelled_at timestamptz
);
CREATE INDEX ad_purchase_date ON ad_purchases(bought DESC,created_at DESC);
CREATE INDEX ad_purchase_prices ON ad_purchases(material_id,supplier_id,bought DESC);
