#!/usr/bin/env python3
"""Gerador offline de SQL e candidato CD M06. Não instala nem conecta ao servidor."""
import argparse
import hashlib
import re
from pathlib import Path

OLD_BLOB='18dd5a486e865ce3ef9a1aefc0b2140c22865101'
SQL_BLOB='041721e2c818cdf8454b695209a244cec0d6e5a5'
OLD_DIGEST='sha256:3bcdacdbae1871aa5bfa2a1c89ebb369919b3c797b0c9dcb590ae90f18137054'

def blob(s):
    b=s.encode('utf-8')
    return hashlib.sha1(('blob %d\0'%len(b)).encode()+b).hexdigest()

def replace(s,a,b,count=1):
    if s.count(a)!=count:
        raise ValueError('Âncora inesperada: '+a[:70])
    return s.replace(a,b)

def expected_pub01(original):
    if blob(original)!=OLD_BLOB: raise ValueError('CD histórico divergente')
    s=replace(original,'== 401 ]] || return 1','== 200 ]] || return 1',2)
    s=replace(s,'=="artdecor-preview-headers,artdecor-preview-auth"','=="artdecor-preview-headers"')
    s=replace(s,'and spec.get("Mode",','and labels.get("traefik.http.middlewares.artdecor-preview-headers.headers.customresponseheaders.X-Robots-Tag")=="noindex, nofollow, noarchive"\nand spec.get("Mode",')
    anchor=' for(const p of ["/","/api/health","/api/account/me"]){'
    s=replace(s,anchor,'''
 const acl=await c.query("SELECT has_any_column_privilege(current_user,$1::text,$3::text) AS orders, has_any_column_privilege(current_user,$2::text,$3::text) AS pos",["public.ad_orders","public.ad_pos_sales","INSERT"]);
 if(acl.rows[0].orders||acl.rows[0].pos)throw Error("sales");
'''+anchor)
    return s

STATE_QUERY="""/* ARTDECOR_M06_STATE */
WITH versions AS (
 SELECT array_agg(version ORDER BY version) v FROM public.ad_schema_migrations
), wanted(name) AS (
 VALUES ('ad_order_accounts'),('ad_order_receipts'),('ad_order_returns'),('ad_order_terms'),('ad_order_reconciliation')
), objects AS (
 SELECT w.name,c.oid,c.relkind,c.relowner FROM wanted w
 LEFT JOIN pg_catalog.pg_namespace n ON n.nspname='public'
 LEFT JOIN pg_catalog.pg_class c ON c.relnamespace=n.oid AND c.relname=w.name
), grants AS (
 SELECT count(oid) n,
 coalesce(bool_and(relkind='r' AND relowner=(SELECT oid FROM pg_roles WHERE rolname='artdecor_owner')
   AND has_table_privilege('artdecor_app',oid,'SELECT') AND has_table_privilege('artdecor_app',oid,'INSERT')
   AND NOT has_table_privilege('artdecor_app',oid,'DELETE,TRUNCATE,TRIGGER,REFERENCES')
   AND CASE WHEN name='ad_order_accounts' THEN
     has_column_privilege('artdecor_app',oid,'due','UPDATE') AND NOT has_table_privilege('artdecor_app',oid,'UPDATE')
     AND NOT EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=objects.oid AND a.attnum>0 AND NOT a.attisdropped
       AND a.attname<>'due' AND has_column_privilege('artdecor_app',objects.oid,a.attnum,'UPDATE'))
   ELSE NOT has_any_column_privilege('artdecor_app',oid,'UPDATE') END),false) valid
 FROM objects
), functions AS (
 SELECT count(*) n FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND proname IN ('ad_check_order_account','ad_check_order_receipt')
), triggers AS (
 SELECT count(*) n FROM pg_trigger t JOIN objects o ON o.oid=t.tgrelid
 WHERE NOT t.tgisinternal AND t.tgenabled='O' AND
 ((o.name='ad_order_accounts' AND t.tgname='ad_order_account_check') OR
 (o.name='ad_order_receipts' AND t.tgname='ad_order_receipt_check'))
)
SELECT CASE WHEN current_user<>'artdecor_owner'
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='artdecor_app' AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls)
 OR pg_has_role('artdecor_app','artdecor_owner','MEMBER')
 OR has_any_column_privilege('artdecor_app','public.ad_orders','INSERT')
 OR has_any_column_privilege('artdecor_app','public.ad_pos_sales','INSERT') THEN 'invalid'
 WHEN v=ARRAY(SELECT generate_series(1,12)) AND grants.n=0 AND functions.n=0 THEN '12'
 WHEN v=ARRAY(SELECT generate_series(1,13)) AND grants.n=5 AND grants.valid AND functions.n=2 AND triggers.n=2 THEN '13'
 ELSE 'invalid' END
 FROM versions,grants,functions,triggers"""
def migration_sql(source,database='artdecor3d'):
    if blob(source)!=SQL_BLOB: raise ValueError('SQL 013 divergente')
    if database not in ('artdecor3d','q05_source','artdecor3d_dev'): raise ValueError('Banco não permitido')
    return """BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=public,pg_catalog;
SELECT pg_advisory_xact_lock(502003);
LOCK TABLE ad_schema_migrations,ad_orders,ad_pos_sales,ad_finance,ad_stock_events,ad_products,ad_pricing IN SHARE ROW EXCLUSIVE MODE;
DO $m06$ BEGIN
 IF current_database()<>'"""+database+"""' OR ("""+STATE_QUERY+""") IS DISTINCT FROM '12' THEN
   RAISE EXCEPTION 'Precondição M06 divergente';
 END IF;
END $m06$;
CREATE TEMP TABLE m06_before ON COMMIT DROP AS SELECT
 (SELECT count(*) FROM ad_orders) orders,(SELECT count(*) FROM ad_pos_sales) sales,
 (SELECT count(*) FROM ad_finance) finance,(SELECT count(*) FROM ad_stock_events) stock,
 (SELECT count(*) FROM ad_products) products,(SELECT count(*) FROM ad_pricing) pricing;
"""+source+"""
INSERT INTO ad_schema_migrations(version) VALUES(13);
DO $m06$ BEGIN
 IF ("""+STATE_QUERY+""") IS DISTINCT FROM '13'
 OR EXISTS(SELECT 1 FROM ad_order_accounts UNION ALL SELECT 1 FROM ad_order_receipts
 UNION ALL SELECT 1 FROM ad_order_returns UNION ALL SELECT 1 FROM ad_order_terms UNION ALL SELECT 1 FROM ad_order_reconciliation)
 OR EXISTS(SELECT 1 FROM m06_before b WHERE
 b.orders<>(SELECT count(*) FROM ad_orders) OR b.sales<>(SELECT count(*) FROM ad_pos_sales)
 OR b.finance<>(SELECT count(*) FROM ad_finance) OR b.stock<>(SELECT count(*) FROM ad_stock_events)
 OR b.products<>(SELECT count(*) FROM ad_products) OR b.pricing<>(SELECT count(*) FROM ad_pricing)) THEN
   RAISE EXCEPTION 'Pós-condição M06 divergente';
 END IF;
END $m06$;
COMMIT;
"""
def candidate_cd(original,installed,revision,old_digest,new_digest):
    if installed!=expected_pub01(original): raise ValueError('CD instalado não corresponde ao PUB-01 reconstruído; revisão manual obrigatória')
    if not re.fullmatch(r'[a-f0-9]{40}',revision) or not all(re.fullmatch(r'sha256:[a-f0-9]{64}',d) for d in (old_digest,new_digest)) or old_digest==new_digest:
        raise ValueError('Revisão/digest inválidos')
    s=installed
    s=replace(s,'baseline_image="$registry@', 'schema13_revision='+revision+'\nold_m05="$registry@'+old_digest+'"\nnew_m06="$registry@'+new_digest+'"\nbaseline_image="$registry@')
    s=replace(s,'and not c.get("Mounts"))','and not any(v.startswith("ALLOW_CHECKOUT=") and v!="ALLOW_CHECKOUT=false" for v in e)\nand not c.get("Mounts"))')
    s=replace(s,'j.user!==null||j.registration!==false','j.user!==null||j.registration!==false||j.checkout!==false')
    s=replace(s,'verify_ci(){',"""schema_state(){
  local cid
  cid="$(docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_db --filter status=running)" || return 1
  [[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || return 1
  timeout 20s docker exec "$cid" psql -X -q -At -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d <<'M06SQL'
BEGIN READ ONLY;
"""+STATE_QUERY+""";
ROLLBACK;
M06SQL
}
verify_ci(){""".replace('BEGIN READ ONLY;\n','').replace('\nROLLBACK;',''))
    # psql read-only via PGOPTIONS, with no data output except state.
    s=replace(s,'timeout 20s docker exec "$cid" psql','timeout 20s docker exec -i -e PGOPTIONS="-c default_transaction_read_only=on -c statement_timeout=5000" "$cid" psql')
    s=replace(s,'for ref in "$baseline" "$revision"; do','for ref in "$baseline" "$schema13_revision" "$revision"; do')
    s=replace(s,'cmp -s "$tmp/schema-$baseline" "$tmp/schema-$revision" || die \'Migrações alteradas. Implantação automática bloqueada; planeje a migração manual.\'',
'''if [[ "$target" == "$old_m05" ]]; then
    cmp -s "$tmp/schema-$baseline" "$tmp/schema-$revision" || die 'Migrações alteradas.'
  else
    [[ "$(schema_state)" == 13 ]] || die 'Migração 013 ainda não confirmada.'
    cmp -s "$tmp/schema-$schema13_revision" "$tmp/schema-$revision" || die 'Migrações alteradas.'
    if [[ "$target" == "$new_m06" ]]; then
      [[ "$revision" == "$schema13_revision" ]] || die 'Revisão M06 divergente.'
    fi
  fi''')
    s=replace(s,'local wanted="$1" cid expected','''local wanted="$1" cid expected schema
  schema="$(schema_state)" || return 1
  if [[ "$wanted" == "$old_m05" ]]; then
    [[ "$schema" == 12 || "$schema" == 13 ]] || return 1
  else
    [[ "$schema" == 13 ]] || return 1
  fi''')
    return s

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('mode',choices=['state','migration','pub01-hash','cd'])
    p.add_argument('--sql',type=Path);p.add_argument('--historical',type=Path);p.add_argument('--installed',type=Path)
    p.add_argument('--revision');p.add_argument('--digest')
    a=p.parse_args()
    if a.mode=='state': print(STATE_QUERY+';')
    elif a.mode=='migration': print(migration_sql(a.sql.read_text()),end='')
    elif a.mode=='pub01-hash': print(hashlib.sha256(expected_pub01(a.historical.read_text()).encode()).hexdigest())
    else: print(candidate_cd(a.historical.read_text(),a.installed.read_text(),a.revision,OLD_DIGEST,a.digest),end='')
if __name__=='__main__': main()
