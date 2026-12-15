CREATE TABLE ad_carts (
 owner_id uuid PRIMARY KEY REFERENCES ad_users ON DELETE CASCADE,
 items jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(items)='object'),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0)
);
CREATE TABLE ad_customers (
 owner_id uuid PRIMARY KEY REFERENCES ad_users ON DELETE CASCADE,
 profile jsonb NOT NULL,
 revision integer NOT NULL DEFAULT 1
);
CREATE TABLE ad_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES ad_users,
 cart_revision integer NOT NULL,
 source text NOT NULL DEFAULT 'site',
 customer jsonb NOT NULL,
 delivery text NOT NULL CHECK(delivery IN ('pickup','delivery')),
 items jsonb NOT NULL CHECK(jsonb_array_length(items)>0),
 total_cents bigint NOT NULL CHECK(total_cents>0),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','preparing','ready','completed','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,cart_revision)
);
CREATE INDEX ad_orders_date ON ad_orders(created_at DESC);
CREATE INDEX ad_orders_customer ON ad_orders(owner_id,created_at DESC);
