#!/usr/bin/env bash
# Bootstrap único de um banco novo ArtDecor na Oracle. Não é um migrador de atualização.
set -euo pipefail
umask 077
die(){ printf '%s\n' "$*" >&2; exit 1; }
service=artdecor3d_db
secret=artdecor3d_app_database_url
dir="$HOME/artdecor3d-deploy"
mkdir -p "$dir"
[[ "$(git -C /opt/artdecor3d rev-parse HEAD)" == e94e15fe6fe90298c75b022fccfb36f9ce9129c7 ]] || die 'Versão base divergente.'
[[ "$(sudo docker service inspect "$service" --format '{{index .Spec.Labels "com.docker.stack.namespace"}}')" == artdecor3d ]] || die 'Stack incorreta.'
ports="$(sudo docker service inspect "$service" --format '{{json .Endpoint.Ports}}')"
[[ "$ports" == null || "$ports" == '[]' ]] || die 'Banco com portas publicadas.'
[[ "$(sudo docker network inspect artdecor3d_internal --format '{{.Internal}} {{.Driver}} {{.Scope}}')" == 'true overlay swarm' ]] || die 'Rede incorreta.'
network_id="$(sudo docker network inspect artdecor3d_internal --format '{{.Id}}')"
[[ "$(sudo docker service inspect "$service" --format '{{range .Spec.TaskTemplate.Networks}}{{.Target}}{{end}}')" == "$network_id" ]] || die 'Banco conectado a rede inesperada.'
cid="$(sudo docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_db --filter status=running)"
[[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || die 'Esperado exatamente um contêiner do banco.'
[[ "$(sudo docker inspect "$cid" --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}')" == artdecor3d_pgdata ]] || die 'Volume incorreto.'
sudo docker exec "$cid" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d
if sudo docker secret inspect "$secret" >/dev/null 2>&1; then die 'Secret já existe; não repetir bootstrap.'; fi
passwordfile="$dir/.app-password"
[[ ! -e "$passwordfile" ]] || die 'Credencial de recuperação existente; não repetir bootstrap.'
check="$(sudo docker exec "$cid" psql -X -At -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d -c "SELECT current_database()||':'||current_user||':'||(SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public')||':'||(SELECT count(*) FROM pg_roles WHERE rolname='artdecor_app')")"
[[ "$check" == artdecor3d:artdecor_owner:0:0 ]] || die 'Banco não está vazio ou identidade inesperada; não repetir bootstrap.'
(set -o noclobber; openssl rand -hex 32 > "$passwordfile")
password="$(cat "$passwordfile")"
[[ "$password" =~ ^[a-f0-9]{64}$ ]] || die 'Falha ao gerar credencial.'
# A senha é transmitida somente pelo stdin; não aparece em argumentos nem em logs normais.
{
  printf '\\set app_password %s\n' "$password"
  cat <<'SQL'
SET LOCAL log_statement = 'none';
SET LOCAL log_min_error_statement = 'panic';
SELECT pg_advisory_xact_lock(502003);
DO $guard$
BEGIN
 IF current_database() <> 'artdecor3d' OR current_user <> 'artdecor_owner'
 OR EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public')
 OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname='artdecor_app')
 THEN RAISE EXCEPTION 'Banco incorreto ou ja inicializado'; END IF;
END
$guard$;
CREATE TABLE ad_schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
CREATE ROLE artdecor_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'app_password';

-- db/001-foundation.sql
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
INSERT INTO ad_schema_migrations(version) VALUES (1);

-- db/002-products.sql
ALTER TABLE ad_products
 ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
 ADD COLUMN category text NOT NULL DEFAULT '',
 ADD COLUMN material text NOT NULL DEFAULT '',
 ADD COLUMN application text NOT NULL DEFAULT '',
 ADD COLUMN thickness_cm numeric(8,2) CHECK(thickness_cm>0),
 ADD COLUMN availability text NOT NULL DEFAULT 'unspecified' CHECK(availability IN ('unspecified','ready','order')),
 ADD COLUMN featured boolean NOT NULL DEFAULT false,
 ADD COLUMN status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','inactive'));

UPDATE ad_products SET material='Gesso',status='active',
 category=CASE WHEN kind='area' THEN 'Placas' ELSE 'Molduras' END,
 application=CASE WHEN kind='area' THEN 'Parede interna' ELSE 'Teto' END
WHERE code IN ('PD01','PR01','MM01','ME01');
INSERT INTO ad_schema_migrations(version) VALUES (2);

-- db/003-pricing.sql
CREATE TABLE ad_pricing (
 product_id uuid NOT NULL REFERENCES ad_products(id) ON DELETE CASCADE,
 version integer NOT NULL CHECK(version>0),
 actor_id uuid REFERENCES ad_users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 inputs jsonb NOT NULL,
 result jsonb NOT NULL,
 PRIMARY KEY(product_id,version)
);
INSERT INTO ad_schema_migrations(version) VALUES (3);

-- db/004-gallery.sql
ALTER TABLE ad_products
 ADD COLUMN gallery jsonb NOT NULL DEFAULT '[]',
 ADD COLUMN storefront jsonb,
 ADD COLUMN published boolean NOT NULL DEFAULT false;

CREATE TABLE ad_photos(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL REFERENCES ad_products(id) ON DELETE CASCADE,
 content bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_photos_product ON ad_photos(product_id);

-- Referências aos originais aprovados, sem regravar os arquivos.
UPDATE ad_products p SET gallery=(
 SELECT jsonb_agg(jsonb_build_object(
 'src','/images/premium/'||lower(p.code)||'/'||f||'.webp',
 'alt',label||' · '||p.name,'label',label,'illustrative',i<=3) ORDER BY i)
 FROM (VALUES (1,'catalogo','Catálogo'),(2,'ambiente','Em ambiente'),(3,'detalhe','Textura'),
 (4,'real-1','Foto real 1'),(5,'real-2','Foto real 2'),(6,'real-3','Foto real 3')) t(i,f,label)
) WHERE code IN ('PD01','PR01','MM01','ME01');

CREATE FUNCTION ad_public_product(p ad_products) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('id',p.code,'name',p.name,'type',p.kind,'width',p.width_cm,
 'height',p.height_cm,'material',p.material,'category',p.category,'application',p.application,
 'description',p.description,'media',p.gallery,'featured',p.featured,'image',p.gallery->0->>'src')
$$;
UPDATE ad_products p SET storefront=ad_public_product(p),published=true
 WHERE jsonb_array_length(gallery)>0 AND status='active';
INSERT INTO ad_schema_migrations(version) VALUES (4);

-- db/005-commerce.sql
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
INSERT INTO ad_schema_migrations(version) VALUES (5);

-- db/006-management.sql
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
INSERT INTO ad_schema_migrations(version) VALUES (6);

-- db/007-guest-cart.sql
CREATE TABLE ad_guest_carts (
 token_hash text PRIMARY KEY,
 items jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(items)='object'),
 revision integer NOT NULL DEFAULT 0,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE INDEX ad_guest_expiry ON ad_guest_carts(expires_at);
INSERT INTO ad_schema_migrations(version) VALUES (7);

-- db/008-stock.sql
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
INSERT INTO ad_schema_migrations(version) VALUES (8);

-- db/009-recipes.sql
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
INSERT INTO ad_schema_migrations(version) VALUES (9);

-- db/010-production.sql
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
INSERT INTO ad_schema_migrations(version) VALUES (10);

-- db/011-pos.sql
ALTER TABLE ad_stock_events DROP CONSTRAINT ad_stock_events_action_check;
ALTER TABLE ad_stock_events ADD CONSTRAINT ad_stock_events_action_check
 CHECK(action IN ('compra','estorno','inventário','mínimo','produção','consumo','pedido','venda PDV','cancelamento PDV'));

CREATE TABLE ad_pos_sales (
 id uuid PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor uuid NOT NULL,
 responsible text NOT NULL,
 channel text NOT NULL CHECK(channel IN ('loja','whatsapp')),
 payment text NOT NULL CHECK(payment IN ('dinheiro','pix','debito','credito')),
 customer jsonb,
 items jsonb NOT NULL CHECK(jsonb_array_length(items)>0),
 rate integer NOT NULL CHECK(rate BETWEEN 0 AND 9999),
 subtotal bigint NOT NULL,
 total bigint NOT NULL CHECK(total>0 AND total<=subtotal),
 received bigint NOT NULL CHECK(received>=total AND (payment='dinheiro' OR received=total)),
 request_hash text NOT NULL,
 cancelled_at timestamptz,
 cancelled_by uuid,
 cancelled_name text,
 reason text,
 CHECK ((cancelled_at IS NULL AND cancelled_by IS NULL AND cancelled_name IS NULL AND reason IS NULL)
   OR (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancelled_name IS NOT NULL AND reason IS NOT NULL))
);
CREATE INDEX ad_pos_date ON ad_pos_sales(created_at DESC,id);
INSERT INTO ad_schema_migrations(version) VALUES (11);

-- db/012-finance.sql
CREATE TABLE ad_finance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source text NOT NULL CHECK(source IN ('manual','sale','purchase','refund','credit')),
 sale uuid REFERENCES ad_pos_sales ON DELETE CASCADE,
 purchase uuid REFERENCES ad_purchases ON DELETE CASCADE,
 UNIQUE(source,sale), UNIQUE(source,purchase),
 description text NOT NULL, category text NOT NULL,
 amount bigint NOT NULL CHECK(amount<>0),
 cost bigint CHECK(cost>=0),
 due date, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 created_by uuid NOT NULL, responsible text NOT NULL,
 paid_at timestamptz, method text, paid_by uuid, paid_name text,
 voided_at timestamptz, voided_by uuid,
 CHECK(paid_at IS NULL OR (method IS NOT NULL AND paid_by IS NOT NULL AND voided_at IS NULL))
);
CREATE INDEX ad_finance_date ON ad_finance(paid_at);
CREATE TABLE ad_drawers (
 id uuid PRIMARY KEY, opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 opening bigint NOT NULL CHECK(opening>=0), opened_by uuid NOT NULL, opener text NOT NULL,
 closed_at timestamptz, expected bigint, counted bigint CHECK(counted>=0),
 closed_by uuid, closer text, note text
);
CREATE UNIQUE INDEX ad_one_drawer ON ad_drawers((true)) WHERE closed_at IS NULL;

-- Vendas já recebidas têm registro de pagamento. Estornos anteriores não comprovam devolução.
INSERT INTO ad_finance(source,sale,description,category,amount,created_at,created_by,responsible,paid_at,method,paid_by,paid_name)
 SELECT 'sale',id,'PDV #'||left(id::text,8),'Vendas',total,created_at,actor,responsible,created_at,payment,actor,responsible FROM ad_pos_sales;
INSERT INTO ad_finance(source,sale,description,category,amount,created_at,created_by,responsible)
 SELECT 'refund',id,'Reembolso PDV #'||left(id::text,8),'Reembolsos',-total,cancelled_at,cancelled_by,cancelled_name
 FROM ad_pos_sales WHERE cancelled_at IS NOT NULL;
INSERT INTO ad_schema_migrations(version) VALUES (12);

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO artdecor_app;
GRANT SELECT ON ad_users TO artdecor_app;
GRANT INSERT(id,email,name,password_hash) ON ad_users TO artdecor_app;
GRANT SELECT,INSERT,DELETE ON ad_sessions TO artdecor_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ad_projects,ad_quotes,ad_auth_limits TO artdecor_app;
GRANT INSERT(actor_id,event,details) ON ad_audit TO artdecor_app;
GRANT USAGE,SELECT ON SEQUENCE ad_audit_id_seq TO artdecor_app;
GRANT SELECT ON ad_products TO artdecor_app;
GRANT INSERT(code,name,kind,width_cm,height_cm,description,category,material,application,thickness_cm,weight_grams,availability,featured,status),
 UPDATE(name,kind,width_cm,height_cm,description,category,material,application,thickness_cm,weight_grams,availability,featured,status,revision)
 ON ad_products TO artdecor_app;
GRANT SELECT,INSERT ON ad_pricing TO artdecor_app; GRANT UPDATE(price_cents) ON ad_products TO artdecor_app;
GRANT SELECT,INSERT,DELETE ON ad_photos TO artdecor_app; GRANT UPDATE(gallery,storefront,published) ON ad_products TO artdecor_app;
GRANT SELECT,INSERT,UPDATE ON ad_carts,ad_customers TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(status,updated_at) ON ad_orders TO artdecor_app;
GRANT SELECT,INSERT,UPDATE ON ad_directory TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(cancelled_at) ON ad_purchases TO artdecor_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ad_guest_carts TO artdecor_app;
GRANT SELECT,INSERT ON ad_stock_events TO artdecor_app; GRANT SELECT ON ad_stock TO artdecor_app;
GRANT SELECT,INSERT ON ad_recipes,ad_batch_costs TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(stage,history,operation) ON ad_production TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(cancelled_at,cancelled_by,cancelled_name,reason) ON ad_pos_sales TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(due,paid_at,method,paid_by,paid_name,voided_at,voided_by) ON ad_finance TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(closed_at,expected,counted,closed_by,closer,note) ON ad_drawers TO artdecor_app;

SQL
} | sudo docker exec -i "$cid" psql -X -q -v ON_ERROR_STOP=1 --single-transaction -U artdecor_owner -d artdecor3d --file=-
printf 'postgresql://artdecor_app:%s@artdecor3d_db:5432/artdecor3d' "$password" | sudo docker secret create "$secret" -
unset password
rm -- "$passwordfile"
sudo docker exec "$cid" psql -X -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d -c 'SELECT count(*) AS migracoes FROM ad_schema_migrations' -c 'SELECT code,name,width_cm,height_cm FROM ad_products ORDER BY code' -c "SELECT rolname,rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname='artdecor_app'" 
printf '%s\n' 'Bootstrap concluído. A aplicação ainda não foi implantada.'
