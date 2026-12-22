import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {ownerPool,assertLocal} from '../../scripts/dev-db.mjs';
import {hashPassword} from '../../lib/server/security.mjs';
assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
assert.equal(process.env.GITHUB_REF,'refs/heads/test/q05-2-laboratorio-v0.8.6');
assert.equal(process.env.H00_DISPOSABLE,'yes');
assertLocal(process.env.DATABASE_URL);assertLocal(process.env.ADMIN_DATABASE_URL);
const password=(await readFile(process.argv[2],'utf8')).trim();
assert.match(password,/^[a-f0-9]{64}$/);
const pool=ownerPool(),c=await pool.connect();
try{
  await c.query('BEGIN');
  assert.equal((await c.query('SELECT count(*)::int AS n FROM ad_users')).rows[0].n,0);
  assert.equal((await c.query('SELECT count(*)::int AS n FROM ad_schema_migrations')).rows[0].n,12);
  await c.query("INSERT INTO ad_users(id,email,name,password_hash,role) VALUES($1,'admin-h00@example.invalid','Administrador fictício H00',$2,'admin')",[randomUUID(),await hashPassword(password)]);
  await c.query("UPDATE ad_products SET price_cents=1000,storefront=jsonb_set(storefront,'{price}','1000'::jsonb) WHERE code IN ('PD01','PR01','MM01','ME01')");
  // Strip all business write privileges. Session/auth bookkeeping remains available.
  await c.query('REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM artdecor_app');
  // Table-wide revoke does not necessarily remove column-level grants.
  const grants=await c.query("SELECT table_name,column_name,privilege_type FROM information_schema.column_privileges WHERE grantee='artdecor_app' AND table_schema='public' AND privilege_type IN ('INSERT','UPDATE','REFERENCES')");
  for(const g of grants.rows){
    assert.match(g.table_name,/^ad_[a-z_]+$/);assert.match(g.column_name,/^[a-z_]+$/);assert.ok(['INSERT','UPDATE','REFERENCES'].includes(g.privilege_type));
    await c.query('REVOKE '+g.privilege_type+' ("'+g.column_name+'") ON "'+g.table_name+'" FROM artdecor_app');
  }
  await c.query('GRANT SELECT ON ALL TABLES IN SCHEMA public TO artdecor_app');
  await c.query('GRANT INSERT,DELETE ON ad_sessions TO artdecor_app; GRANT INSERT,UPDATE,DELETE ON ad_auth_limits TO artdecor_app; GRANT INSERT(actor_id,event,details) ON ad_audit TO artdecor_app; GRANT DELETE ON ad_guest_carts TO artdecor_app');
  // mergeGuest writes only when a guest cookie is present; login test uses fresh admin session.
  const allowed=['ad_sessions','ad_auth_limits','ad_audit','ad_guest_carts'];
  const writes=await c.query("SELECT table_name FROM information_schema.table_privileges WHERE grantee='artdecor_app' AND table_schema='public' AND privilege_type IN ('INSERT','UPDATE','DELETE','TRUNCATE')");
  assert.ok(writes.rows.every(g=>allowed.includes(g.table_name)));
  const cols=await c.query("SELECT table_name FROM information_schema.column_privileges WHERE grantee='artdecor_app' AND table_schema='public' AND privilege_type IN ('INSERT','UPDATE')");
  assert.ok(cols.rows.every(g=>allowed.includes(g.table_name)));
  await c.query('COMMIT');console.log('H00 SEED: 12 migrations, 4 sample products, synthetic admin; business writes revoked');
}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}
