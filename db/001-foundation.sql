CREATE TABLE IF NOT EXISTS ad_users (
 id uuid PRIMARY KEY, email text NOT NULL UNIQUE CHECK (length(email)<=254), name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','staff','admin')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ad_sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES ad_users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ad_sessions_user_idx ON ad_sessions(user_id);
CREATE INDEX IF NOT EXISTS ad_sessions_expiry_idx ON ad_sessions(expires_at);
CREATE TABLE IF NOT EXISTS ad_projects (
 owner_id uuid NOT NULL REFERENCES ad_users(id) ON DELETE CASCADE, project_id text NOT NULL,
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'), revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,project_id)
);
CREATE TABLE IF NOT EXISTS ad_quotes (
 owner_id uuid PRIMARY KEY REFERENCES ad_users(id) ON DELETE CASCADE, data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ad_auth_limits (
 key text PRIMARY KEY, count integer NOT NULL, until_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS ad_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES ad_users(id) ON DELETE SET NULL,
 event text NOT NULL, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ad_products (
 code text PRIMARY KEY, name text NOT NULL, kind text NOT NULL CHECK(kind IN ('area','linear')),
 width_cm numeric(8,2) NOT NULL CHECK(width_cm>0), height_cm numeric(8,2) NOT NULL CHECK(height_cm>0),
 description text NOT NULL, price_cents bigint CHECK(price_cents>=0), weight_grams integer CHECK(weight_grams>0)
);
INSERT INTO ad_products(code,name,kind,width_cm,height_cm,description) VALUES
 ('PD01','Placa Diamante','area',38,38,'Relevo geométrico facetado para paredes de destaque.'),
 ('PR01','Placa Ripado','area',39,39,'Linhas verticais e textura para ambientes contemporâneos.'),
 ('MM01','Moldura Moderna','linear',49.5,16.5,'Faixa lisa e friso superior para acabamento de teto.'),
 ('ME01','Moldura Escadinha','linear',49.5,8,'Perfil em três degraus para acabamento de teto.') ON CONFLICT(code) DO NOTHING;
