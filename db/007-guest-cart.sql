CREATE TABLE ad_guest_carts (
 token_hash text PRIMARY KEY,
 items jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(items)='object'),
 revision integer NOT NULL DEFAULT 0,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE INDEX ad_guest_expiry ON ad_guest_carts(expires_at);
