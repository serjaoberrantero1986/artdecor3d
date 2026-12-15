CREATE TABLE ad_pricing (
 product_id uuid NOT NULL REFERENCES ad_products(id) ON DELETE CASCADE,
 version integer NOT NULL CHECK(version>0),
 actor_id uuid REFERENCES ad_users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 inputs jsonb NOT NULL,
 result jsonb NOT NULL,
 PRIMARY KEY(product_id,version)
);
