import {readFile} from 'node:fs/promises';
import {ownerPool,assertLocal} from './dev-db.mjs';
const url=assertLocal(process.env.DATABASE_URL);const password=process.env.DATABASE_APP_PASSWORD;
if(url.username!=='artdecor_app'||!password||password.length<32||decodeURIComponent(url.password)!==password)throw Error('Credenciais locais inválidas.');
const pool=ownerPool();let c;
try{c=await pool.connect();await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(502003)');await c.query('CREATE TABLE IF NOT EXISTS ad_schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');const version=await c.query('SELECT version FROM ad_schema_migrations WHERE version=1');if(!version.rowCount){await c.query(await readFile(new URL('../db/001-foundation.sql',import.meta.url),'utf8'));await c.query('INSERT INTO ad_schema_migrations(version) VALUES(1)');}const exists=await c.query("SELECT 1 FROM pg_roles WHERE rolname='artdecor_app'");const {rows}=await c.query("SELECT format('"+(exists.rowCount?'ALTER':'CREATE')+" ROLE artdecor_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L',$1::text) AS command",[password]);await c.query(rows[0].command);await c.query(`REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO artdecor_app;
GRANT SELECT ON ad_users TO artdecor_app;
GRANT INSERT(id,email,name,password_hash) ON ad_users TO artdecor_app;
GRANT SELECT,INSERT,DELETE ON ad_sessions TO artdecor_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ad_projects,ad_quotes,ad_auth_limits TO artdecor_app;
GRANT INSERT(actor_id,event,details) ON ad_audit TO artdecor_app;
GRANT USAGE,SELECT ON SEQUENCE ad_audit_id_seq TO artdecor_app;
GRANT SELECT ON ad_products TO artdecor_app;`);
const products=await c.query('SELECT version FROM ad_schema_migrations WHERE version=2');
if(!products.rowCount){
  await c.query(await readFile(new URL('../db/002-products.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(2)');
}
await c.query(`GRANT INSERT(code,name,kind,width_cm,height_cm,description,category,material,application,thickness_cm,weight_grams,availability,featured,status),
 UPDATE(name,kind,width_cm,height_cm,description,category,material,application,thickness_cm,weight_grams,availability,featured,status,revision)
 ON ad_products TO artdecor_app`);
const pricing=await c.query('SELECT version FROM ad_schema_migrations WHERE version=3');
if(!pricing.rowCount){
  await c.query(await readFile(new URL('../db/003-pricing.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(3)');
}
await c.query('GRANT SELECT,INSERT ON ad_pricing TO artdecor_app; GRANT UPDATE(price_cents) ON ad_products TO artdecor_app');
const gallery=await c.query('SELECT version FROM ad_schema_migrations WHERE version=4');
if(!gallery.rowCount){
  await c.query(await readFile(new URL('../db/004-gallery.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(4)');
}
await c.query('GRANT SELECT,INSERT,DELETE ON ad_photos TO artdecor_app; GRANT UPDATE(gallery,storefront,published) ON ad_products TO artdecor_app');
const commerce=await c.query('SELECT version FROM ad_schema_migrations WHERE version=5');
if(!commerce.rowCount){
  await c.query(await readFile(new URL('../db/005-commerce.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(5)');
}
await c.query(`GRANT SELECT,INSERT,UPDATE ON ad_carts,ad_customers TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(status,updated_at) ON ad_orders TO artdecor_app`);
const management=await c.query('SELECT version FROM ad_schema_migrations WHERE version=6');
if(!management.rowCount){
  await c.query(await readFile(new URL('../db/006-management.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(6)');
}
await c.query(`GRANT SELECT,INSERT,UPDATE ON ad_directory TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(cancelled_at) ON ad_purchases TO artdecor_app`);
const guest=await c.query('SELECT version FROM ad_schema_migrations WHERE version=7');
if(!guest.rowCount){
  await c.query(await readFile(new URL('../db/007-guest-cart.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(7)');
}
await c.query('GRANT SELECT,INSERT,UPDATE,DELETE ON ad_guest_carts TO artdecor_app');
const stock=await c.query('SELECT version FROM ad_schema_migrations WHERE version=8');
if(!stock.rowCount){
  await c.query(await readFile(new URL('../db/008-stock.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(8)');
}
await c.query('GRANT SELECT,INSERT ON ad_stock_events TO artdecor_app; GRANT SELECT ON ad_stock TO artdecor_app');
const recipes=await c.query('SELECT version FROM ad_schema_migrations WHERE version=9');
if(!recipes.rowCount){
  await c.query(await readFile(new URL('../db/009-recipes.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(9)');
}
await c.query('GRANT SELECT,INSERT ON ad_recipes,ad_batch_costs TO artdecor_app');
const production=await c.query('SELECT version FROM ad_schema_migrations WHERE version=10');
if(!production.rowCount){
  await c.query(await readFile(new URL('../db/010-production.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(10)');
}
await c.query('GRANT SELECT,INSERT,UPDATE(stage,history,operation) ON ad_production TO artdecor_app');
const pos=await c.query('SELECT version FROM ad_schema_migrations WHERE version=11');
if(!pos.rowCount){
  await c.query(await readFile(new URL('../db/011-pos.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(11)');
}
await c.query('GRANT SELECT,INSERT,UPDATE(cancelled_at,cancelled_by,cancelled_name,reason) ON ad_pos_sales TO artdecor_app');
const finance=await c.query('SELECT version FROM ad_schema_migrations WHERE version=12');
if(!finance.rowCount){
  await c.query(await readFile(new URL('../db/012-finance.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(12)');
}
await c.query(`GRANT SELECT,INSERT,UPDATE(due,paid_at,method,paid_by,paid_name,voided_at,voided_by) ON ad_finance TO artdecor_app;
GRANT SELECT,INSERT,UPDATE(closed_at,expected,counted,closed_by,closer,note) ON ad_drawers TO artdecor_app`);
const orderFinance=await c.query('SELECT version FROM ad_schema_migrations WHERE version=13');
if(!orderFinance.rowCount){
  await c.query(await readFile(new URL('../db/013-order-finance.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(13)');
}
const policy=await c.query('SELECT version FROM ad_schema_migrations WHERE version=14');
if(!policy.rowCount){
  await c.query(await readFile(new URL('../db/014-order-policy.sql',import.meta.url),'utf8'));
  await c.query('INSERT INTO ad_schema_migrations(version) VALUES(14)');
}
await c.query('COMMIT');console.log('Banco atualizado até a migração 014.');}catch(e){await c?.query('ROLLBACK').catch(()=>{});console.error('Falha na migração:',e.code??e.name);process.exitCode=1;}finally{c?.release();await pool.end();}
