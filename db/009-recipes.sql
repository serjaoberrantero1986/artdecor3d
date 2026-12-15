CREATE TABLE ad_recipes (
 product uuid REFERENCES ad_products(id) ON DELETE CASCADE,
 version integer CHECK(version>0),
 pieces integer NOT NULL CHECK(pieces>0),
 inputs jsonb NOT NULL CHECK(jsonb_array_length(inputs)>0),
 extra bigint NOT NULL CHECK(extra>=0),
 actor uuid NOT NULL,
 responsible text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(product,version)
);
CREATE TABLE ad_batch_costs (
 operation uuid PRIMARY KEY,
 product uuid NOT NULL REFERENCES ad_products(id) ON DELETE CASCADE,
 version integer,
 FOREIGN KEY(product,version) REFERENCES ad_recipes(product,version) ON DELETE CASCADE,
 report jsonb NOT NULL
);
