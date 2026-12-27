import sys
"""Q05.1: scripts operacionais originais, dependências simuladas e recuperação sintética real."""
import fcntl
import importlib.util
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess as sp
import tarfile
import tempfile
import unittest
from datetime import datetime, timezone
from io import BytesIO

LAB=Path('/lab')
F=LAB/'fixture'
B=Path('/var/backups/artdecor3d')
C=Path('/etc/artdecor3d/backup')
S=Path('/var/lib/artdecor3d-deploy')
REG='ghcr.io/serjaoberrantero1986/artdecor3d'
OLD=REG+'@sha256:'+'a'*64
NEW=REG+'@sha256:'+'b'*64
OLD_NAME='backup-20000101T000000Z'
FILES=('artdecor3d.dump','toc.txt','metadata.txt')
def guard_lab():
    assert os.geteuid()==0 and os.environ.get('Q05_LAB')=='synthetic-only'
    assert Path('/.dockerenv').is_file() and (LAB/'.q05-disposable').is_file()
    assert not Path('/var/run/docker.sock').exists() and not Path('/run/docker.sock').exists()
    assert set(os.listdir('/sys/class/net'))=={'lo'}, 'rede de laboratório não isolada'
def execute(args, **kw):
    return sp.run(args, check=True, stdout=sp.PIPE, stderr=sp.PIPE, timeout=90, **kw)
def reset():
    guard_lab()
    for path in (F,B,C,S):
        if path.exists(): shutil.rmtree(path)
        path.mkdir(parents=True,mode=0o700)
    (F/'remote').mkdir()
    (F/'events').touch()
    (F/'live').write_text(OLD+'\n')
    (S/'current').write_text(OLD+'\n')
    (C/'rclone.conf').write_text('# synthetic mock only\n')
    (C/'rclone.conf').chmod(0o600)
    execute(['age-keygen','-o',str(F/'synthetic.agekey')])
    key=execute(['age-keygen','-y',str(F/'synthetic.agekey')]).stdout
    (C/'recipient.txt').write_bytes(key)
def checksums(path):
    (path/'SHA256SUMS').write_text(''.join(hashlib.sha256((path/n).read_bytes()).hexdigest()+'  '+n+'\n' for n in FILES))
def fixture_backup(name=None):
    name=name or datetime.now(timezone.utc).strftime('backup-%Y%m%dT%H%M%SZ')
    p=B/name;p.mkdir()
    for n in FILES:(p/n).write_text('synthetic '+n+'\n')
    checksums(p)
    return p
def load_m06():
    spec=importlib.util.spec_from_file_location('m06',LAB/'deploy/oracle-m06-prepare.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

def events():
    return (F/'events').read_text().splitlines()
class ScriptTests(unittest.TestCase):
    def setUp(self): reset()
    def run_script(self,script,action,case='ok',success=True):
        env={'PATH':'/usr/sbin:/usr/bin:/sbin:/bin','LANG':'C.UTF-8','HOME':'/tmp','Q05_LAB':'synthetic-only','Q05_CASE':case}
        r=sp.run(['/bin/bash',str(LAB/'deploy'/script),action],env=env,stdin=sp.DEVNULL,stdout=sp.PIPE,stderr=sp.STDOUT,text=True,timeout=75)
        self.assertFalse(any(x.startswith('UNEXPECTED') for x in events()),events())
        self.assertEqual(r.returncode==0,success,r.stdout)
        self.assertFalse(any(p.name.startswith(('.partial.','.restore.','.r2-work.','.work.')) for root in (B,S) for p in root.iterdir()),r.stdout)
        return r.stdout
    def assert_cd_untouched(self):
        self.assertEqual((S/'current').read_text().strip(),OLD)
        self.assertEqual((F/'live').read_text().strip(),OLD)
        self.assertFalse((S/'pending').exists());self.assertFalse((S/'failed').exists())
        self.assertFalse(any(x.startswith('update-') for x in events()))
    def test_cd_rejects_before_update(self):
        for case,marker in [('guard','Configuração de segurança'),('network','Redes divergentes'),('manifest','Manifesto inválido'),('bad_digest','Manifesto inválido'),('ci','CI aprovada'),('schema','Migrações alteradas'),('migrator','Migrações alteradas'),('old_unhealthy','Versão anterior não saudável'),('pull_fail',''),('arch','Arquitetura incorreta'),('revision','Revisão da imagem divergente'),('source','Origem da imagem divergente'),('root_user','Imagem não utiliza usuário node'),('local_fail',''),('remote_fail','')]:
            with self.subTest(case=case):
                reset()
                out=self.run_script('oracle-cd.sh','check',case,False)
                self.assertIn(marker,out)
                self.assert_cd_untouched()
                if case=='local_fail':
                    self.assertIn('local-backup',events());self.assertNotIn('remote-backup',events())
                elif case=='remote_fail':
                    self.assertIn('remote-backup',events())
                else:
                    self.assertNotIn('local-backup',events())
    def test_cd_pending_failed_and_lock(self):
        for case in ('pending','failed','lock','drift'):
            with self.subTest(case=case):
                reset()
                if case=='pending': (S/'pending').write_text(OLD+'\n'+NEW+'\n')
                if case=='failed': (S/'failed').write_text(NEW+'\n')
                if case=='drift': (F/'live').write_text(NEW+'\n')
                with (S/'.lock').open('a') as lock:
                    if case=='lock':fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
                    out=self.run_script('oracle-cd.sh','check',success=False)
                self.assertIn({'pending':'Implantação anterior interrompida','failed':'Versão já falhou','lock':'Outra implantação','drift':'Imagem alterada fora'}[case],out)
                self.assertNotIn('pull',events());self.assertNotIn('local-backup',events())
                self.assertEqual((S/'current').read_text().strip(),OLD)
                if case=='pending':self.assertEqual((S/'pending').read_text(),OLD+'\n'+NEW+'\n')
                if case=='failed':self.assertEqual((S/'failed').read_text().strip(),NEW)
    def test_cd_same_and_success(self):
        self.assertIn('nenhum serviço atualizado',self.run_script('oracle-cd.sh','check','same'))
        self.assert_cd_untouched()
        reset()
        self.assertIn('CD IMPLANTACAO OK',self.run_script('oracle-cd.sh','check'))
        self.assertEqual((S/'current').read_text().strip(),NEW)
        self.assertEqual((F/'live').read_text().strip(),NEW)
        self.assertFalse((S/'pending').exists());self.assertFalse((S/'failed').exists())
        ev=events()
        self.assertLess(ev.index('local-backup'),ev.index('remote-backup'))
        self.assertLess(ev.index('remote-backup'),ev.index('update-new'))
    def test_cd_rollback_and_failed_state(self):
        for case in ('native_rollback','update_fail','probe_fail','node_probe_fail','https_fail','guard_after','rollback_fail'):
            with self.subTest(case=case):
                reset()
                out=self.run_script('oracle-cd.sh','check',case,False)
                self.assertEqual((S/'failed').read_text().strip(),NEW)
                self.assertEqual((S/'current').read_text().strip(),OLD)
                if case=='rollback_fail':
                    self.assertIn('Reversão falhou',out)
                    self.assertTrue((S/'pending').exists())
                    self.assertEqual((F/'live').read_text().strip(),NEW)
                else:
                    self.assertIn('imagem anterior restaurada',out)
                    self.assertFalse((S/'pending').exists())
                    self.assertEqual((F/'live').read_text().strip(),OLD)
                    self.assertEqual('update-old' in events(),case!='native_rollback')
    def test_m06_cd_schema_and_rollback(self):
        helper=load_m06()
        original=(LAB/'deploy/oracle-cd.sh').read_text()
        pub01=helper.expected_pub01(original)
        print('MOD06 PUB01 SHA256 ESPERADO: '+hashlib.sha256(pub01.encode()).hexdigest(),flush=True)
        with self.assertRaises(ValueError):
            helper.candidate_cd(original,pub01+'\n','f'*40,OLD.split('@')[1],NEW.split('@')[1])
        candidate=helper.candidate_cd(original,pub01,'f'*40,OLD.split('@')[1],NEW.split('@')[1])
        # O simulador usa a revisão c*40; a baseline f*40 permite próximas revisões de mesmo schema.
        candidate=candidate.replace('new_m06="$registry@'+NEW.split('@')[1]+'"','new_m06="$registry@sha256:'+'9'*64+'"')
        path=LAB/'deploy/oracle-m06-candidate.sh'
        path.write_text(candidate)
        try:
            execute(['/bin/bash','-n',str(path)])
            for case in ('m06_12','m06_invalid','m06_schema','m06_migrator','m06_checkout','m06_noindex','m06_ok','m06_probe_fail','m06_same12','m06_same13'):
                with self.subTest(case=case):
                    reset()
                    success=case in ('m06_ok','m06_same12','m06_same13')
                    out=self.run_script(path.name,'check',case,success)
                    if case=='m06_ok':
                        self.assertEqual((F/'live').read_text().strip(),NEW)
                        self.assertEqual((S/'current').read_text().strip(),NEW)
                    elif case=='m06_probe_fail':
                        self.assertIn('imagem anterior restaurada',out)
                        self.assertEqual((F/'live').read_text().strip(),OLD)
                        self.assertIn('update-old',events())
                        self.assertFalse((S/'pending').exists())
                    else:
                        self.assert_cd_untouched()
                        self.assertNotIn('local-backup',events())
            reset()
            path.write_text(helper.candidate_cd(original,pub01,'c'*40,OLD.split('@')[1],NEW.split('@')[1]))
            self.assertIn('CD IMPLANTACAO OK',self.run_script(path.name,'check','m06_ok'))
            print('MOD06 CD OK: 11 cenários isolados, schema 12/13, drift, checkout, noindex, promoção e rollback de imagem.',flush=True)
        finally:
            path.unlink(missing_ok=True)
    def test_backup_failure_never_prunes(self):
        for case in ('stack','no_container','volume','identity','dump_fail','empty_dump','toc_fail','dump_read_fail'):
            with self.subTest(case=case):
                reset()
                old=fixture_backup(OLD_NAME);os.utime(old,(946684800,946684800))
                self.run_script('oracle-backup.sh','backup',case,False)
                self.assertEqual([p.name for p in B.glob('backup-*')],[OLD_NAME])
                self.assertTrue((old/'artdecor3d.dump').exists())
    def test_backup_success_retention_and_lock(self):
        old=fixture_backup(OLD_NAME);os.utime(old,(946684800,946684800))
        foreign=B/'unrelated';foreign.mkdir();os.utime(foreign,(946684800,946684800))
        with (B/'.lock').open('a') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            self.assertIn('Outra operação',self.run_script('oracle-backup.sh','backup',success=False))
        self.assertTrue(old.exists());self.assertNotIn('dump',events())
        self.assertIn('BACKUP OK',self.run_script('oracle-backup.sh','backup'))
        self.assertFalse(old.exists());self.assertTrue(foreign.exists())
        archives=list(B.glob('backup-*'));self.assertEqual(len(archives),1)
        execute(['sha256sum','-c','SHA256SUMS'],cwd=archives[0])
    def test_restore_rejections_and_cleanup(self):
        for case in ('checksum','restore_image','not_ready','restore_fail','structure','ok'):
            with self.subTest(case=case):
                reset();p=fixture_backup()
                if case=='checksum':(p/'artdecor3d.dump').write_text('corrupt')
                out=self.run_script('oracle-backup.sh','restore-test',case,case=='ok')
                self.assertFalse((F/'restore-running').exists())
                if case in ('not_ready','restore_fail','structure','ok'):self.assertIn('restore-stop',events())
                else:self.assertNotIn('restore-start',events())
                self.assertEqual((B/'.restore-verified').exists(),case=='ok')
                if case=='ok':self.assertIn('RESTAURACAO ISOLADA OK',out)
    def test_r2_failure_no_retention(self):
        for case in ('checksum','capacity','upload_fail','remote_hash','missing_listing','stale','recipient'):
            with self.subTest(case=case):
                reset();p=fixture_backup(OLD_NAME if case=='stale' else None)
                old=F/'remote'/(OLD_NAME+'.tar.age');old.write_bytes(b'older synthetic')
                if case=='checksum':(p/'toc.txt').write_text('corrupt')
                if case=='recipient':(C/'recipient.txt').write_text('invalid')
                self.run_script('oracle-r2-backup.sh','daily',case,False)
                self.assertTrue(old.exists())
                self.assertFalse((C/'.r2-daily-verified').exists())
                self.assertFalse(any(x.startswith('r2-delete') for x in events()))
                if case in ('checksum','capacity','stale','recipient'):self.assertNotIn('r2-copy',events())
    def test_r2_success_idempotence_retention(self):
        p=fixture_backup()
        old=F/'remote'/(OLD_NAME+'.tar.age');old.write_bytes(b'older synthetic')
        unrelated=F/'remote'/'unrelated.txt';unrelated.write_bytes(b'keep')
        self.assertIn('R2 DIARIO OK',self.run_script('oracle-r2-backup.sh','daily'))
        self.assertFalse(old.exists());self.assertTrue(unrelated.exists())
        self.assertEqual((C/'.r2-daily-verified').read_text().strip(),p.name)
        obj=p.name+'.tar.age';cipher=(p/obj).read_bytes()
        self.assertEqual(cipher,(F/'remote'/obj).read_bytes())
        self.assertIn('R2 UPLOAD OK',self.run_script('oracle-r2-backup.sh','send'))
        self.assertEqual(cipher,(p/obj).read_bytes())
        self.assertIn('terminal interativo',self.run_script('oracle-r2-backup.sh','recovery-test',success=False))
    def test_documented_recovery_synthetic(self):
        # PostgreSQL real por socket Unix, somente no contêiner; nenhuma porta.
        doc=(LAB/'docs/recuperacao-de-desastres.md').read_text()
        def snippet(start):
            marker=start+" <<'PY'\n"
            self.assertEqual(doc.count(marker),1)
            return doc.split(marker,1)[1].split('\nPY\n',1)[0]
        extract=snippet('python3 - "$WORK/recovered.tar" "$WORK/files"')
        verify=snippet('python3 - "$WORK/files/SHA256SUMS"')
        work=F/'pg';work.mkdir();work.chmod(0o755)
        pgdata=work/'data';sock=work/'socket'
        pgdata.mkdir();sock.mkdir()
        import pwd
        uid=pwd.getpwnam('postgres').pw_uid;gid=pwd.getpwnam('postgres').pw_gid
        for p in (F,work,pgdata,sock):
            if p==F:p.chmod(0o711)
            else:os.chown(p,uid,gid)
        env=dict(os.environ,PGHOST=str(sock),PGUSER='artdecor_owner',PGPORT='5432')
        def pg(args,**kw):return execute(args,env=env,**kw)
        def sql(db,text):return pg(['psql','-X','-v','ON_ERROR_STOP=1','-At','-d',db,'-c',text]).stdout.decode().strip()
        def code_run(code,*args,success=True):
            r=sp.run(['/usr/bin/python3','-',*map(str,args)],input=code.encode(),stdout=sp.PIPE,stderr=sp.PIPE,timeout=20)
            self.assertEqual(r.returncode==0,success,r.stderr.decode())
        execute(['gosu','postgres','initdb','-D',str(pgdata),'-U','artdecor_owner','-A','trust'])
        try:
            execute(['gosu','postgres','pg_ctl','-D',str(pgdata),'-l',str(work/'pg.log'),'-o',"-h '' -k "+str(sock),'-w','start'])
            pg(['createdb','q05_source'])
            sql('q05_source','CREATE ROLE artdecor_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; CREATE TABLE ad_schema_migrations(version integer PRIMARY KEY, applied_at timestamptz DEFAULT now());')
            migrations=sorted((LAB/'db').glob('*.sql'));self.assertEqual([p.name[:3] for p in migrations],[f'{i:03d}' for i in range(1,15)])
            # Este cenário histórico continua deliberadamente no schema 013.
            migrations=migrations[:13]
            for i,path in enumerate(migrations[:12],1):
                pg(['psql','-X','-v','ON_ERROR_STOP=1','-d','q05_source','-f',str(path)])
                sql('q05_source',f'INSERT INTO ad_schema_migrations(version) VALUES({i})')
            # Upgrade real 012 -> 013 with synthetic legacy records and production-like commercial ACL.
            sql('q05_source',"""GRANT SELECT,UPDATE(status,updated_at) ON ad_orders TO artdecor_app;
                GRANT SELECT,UPDATE(cancelled_at,cancelled_by,cancelled_name,reason) ON ad_pos_sales TO artdecor_app;
                INSERT INTO ad_users(id,email,name,password_hash) VALUES
                  ('22222222-2222-2222-2222-222222222222','upgrade@example.invalid','Synthetic upgrade','not-real');
                INSERT INTO ad_orders(id,owner_id,cart_revision,customer,delivery,items,total_cents,status) VALUES
                  ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222',1,'{}','pickup',
                   '[{"code":"PD01","name":"Synthetic","price":850,"quantity":1}]',850,'completed');
                INSERT INTO ad_finance(id,source,description,category,amount,created_by,responsible) VALUES
                  ('44444444-4444-4444-4444-444444444444','manual','Synthetic baseline','Test',-123,
                   '22222222-2222-2222-2222-222222222222','Synthetic');""")
            helper=load_m06()
            migration=migrations[12].read_text()
            self.assertEqual(sql('q05_source',helper.STATE_QUERY),'12')
            wrapped=helper.migration_sql(migration,'q05_source')
            # Falha forçada depois do DDL: a transação não deixa versão ou tabelas novas.
            broken=wrapped.replace('COMMIT;','SELECT 1/0; COMMIT;')
            bad=sp.run(['psql','-X','-v','ON_ERROR_STOP=1','-At','-d','q05_source','-c',broken],env=env,stdout=sp.PIPE,stderr=sp.PIPE,timeout=30)
            self.assertNotEqual(bad.returncode,0)
            self.assertEqual(sql('q05_source',helper.STATE_QUERY),'12')
            sql('q05_source',wrapped)
            self.assertEqual(sql('q05_source',helper.STATE_QUERY),'13')
            bad=sp.run(['psql','-X','-v','ON_ERROR_STOP=1','-At','-d','q05_source','-c',wrapped],env=env,stdout=sp.PIPE,stderr=sp.PIPE,timeout=30)
            self.assertNotEqual(bad.returncode,0)
            self.assertEqual(sql('q05_source',helper.STATE_QUERY),'13')
            self.assertEqual(sql('q05_source',"SELECT total_cents FROM ad_orders WHERE id='33333333-3333-3333-3333-333333333333'"),'850')
            self.assertEqual(sql('q05_source',"SELECT amount FROM ad_finance WHERE id='44444444-4444-4444-4444-444444444444'"),'-123')
            self.assertEqual(sql('q05_source',"SELECT (SELECT count(*) FROM ad_order_accounts)+(SELECT count(*) FROM ad_order_receipts)"),'0')
            acl="""SELECT NOT has_any_column_privilege('artdecor_app','ad_orders','INSERT')
               AND NOT has_any_column_privilege('artdecor_app','ad_pos_sales','INSERT')
               AND has_table_privilege('artdecor_app','ad_order_accounts','INSERT')
               AND has_table_privilege('artdecor_app','ad_order_receipts','INSERT')
               AND NOT has_any_column_privilege('artdecor_app','ad_order_receipts','UPDATE')
               AND NOT has_table_privilege('artdecor_app','ad_order_receipts','DELETE')"""
            self.assertEqual(sql('q05_source',acl),'t')
            sql('q05_source',"""BEGIN; SET LOCAL ROLE artdecor_app;
                INSERT INTO ad_order_accounts(order_id,total,actor,responsible) VALUES
                 ('33333333-3333-3333-3333-333333333333',850,'22222222-2222-2222-2222-222222222222','Synthetic');
                INSERT INTO ad_order_receipts(id,order_id,amount,method,actor,responsible) VALUES
                 ('55555555-5555-5555-5555-555555555555','33333333-3333-3333-3333-333333333333',300,'pix','22222222-2222-2222-2222-222222222222','Synthetic');
                DO $$ BEGIN
                 BEGIN
                  INSERT INTO ad_order_receipts(id,order_id,amount,method,actor,responsible) VALUES
                   ('66666666-6666-6666-6666-666666666666','33333333-3333-3333-3333-333333333333',551,'pix','22222222-2222-2222-2222-222222222222','Synthetic');
                  RAISE EXCEPTION 'overpayment unexpectedly allowed';
                 EXCEPTION WHEN check_violation THEN NULL;
                 END;
                END $$; ROLLBACK;""")
            self.assertEqual(sql('q05_source',"SELECT (SELECT count(*) FROM ad_order_accounts)+(SELECT count(*) FROM ad_order_receipts)"),'0')
            print('MOD06 MIGRACAO OK: upgrade 012->013, dados legados intactos, sem backfill, ACL comercial preservada e limite de recebimento.',flush=True)
            sql('q05_source',"GRANT USAGE ON SCHEMA public TO artdecor_app; GRANT SELECT ON ad_products TO artdecor_app; INSERT INTO ad_users(id,email,name,password_hash,role) VALUES('11111111-1111-1111-1111-111111111111','synthetic@example.invalid','Fixture','not-a-real-password-hash','admin');")
            # Clone descartável: valida upgrade 013 -> 014 sem alterar cenário de recuperação 013.
            pg(['createdb','-T','q05_source','q05_upgrade014'])
            upgrade=(LAB/'db'/'014-order-policy.sql').read_text()
            wrapped14='BEGIN; '+upgrade+' INSERT INTO ad_schema_migrations(version) VALUES(14); COMMIT;'
            broken14=wrapped14.replace('COMMIT;','SELECT 1/0; COMMIT;')
            bad=sp.run(['psql','-X','-v','ON_ERROR_STOP=1','-At','-d','q05_upgrade014','-c',broken14],env=env,stdout=sp.PIPE,stderr=sp.PIPE,timeout=30)
            self.assertNotEqual(bad.returncode,0)
            self.assertEqual(sql('q05_upgrade014','SELECT max(version) FROM ad_schema_migrations'),'13')
            self.assertEqual(sql('q05_upgrade014',"SELECT to_regclass('ad_order_partial_returns') IS NULL"),'t')
            sql('q05_upgrade014',wrapped14)
            self.assertEqual(sql('q05_upgrade014','SELECT max(version) FROM ad_schema_migrations'),'14')
            self.assertEqual(sql('q05_upgrade014',"SELECT total_cents FROM ad_orders WHERE id='33333333-3333-3333-3333-333333333333'"),'850')
            self.assertEqual(sql('q05_upgrade014',"SELECT amount FROM ad_finance WHERE id='44444444-4444-4444-4444-444444444444'"),'-123')
            self.assertEqual(sql('q05_upgrade014',acl),'t')
            self.assertEqual(sql('q05_upgrade014',"SELECT has_table_privilege('artdecor_app','ad_order_partial_returns','SELECT') AND NOT has_table_privilege('artdecor_app','ad_order_partial_returns','INSERT')"),'t')
            self.assertEqual(sql('q05_upgrade014','SELECT (SELECT count(*) FROM ad_order_item_costs)+(SELECT count(*) FROM ad_order_partial_returns)+(SELECT count(*) FROM ad_order_partial_lines)+(SELECT count(*) FROM ad_order_term_versions)'),'0')
            print('MOD06 MIGRACAO 014: upgrade sintético, rollback DDL, sentinelas e ACL preservados.',flush=True)
            # Exercita os triggers diferidos com registros exclusivamente sintéticos.
            db14='q05_upgrade014'
            oid='33333333-3333-3333-3333-333333333333'
            actor='22222222-2222-2222-2222-222222222222'
            sql(db14,f"""UPDATE ad_orders SET items='[{{"code":"PD01","name":"Synthetic","price":425,"quantity":2}}]' WHERE id='{oid}';
                INSERT INTO ad_order_accounts(order_id,total,cost,actor,responsible)
                VALUES('{oid}',850,400,'{actor}','Synthetic');
                INSERT INTO ad_order_item_costs(order_id,code,quantity,price,line_cost,evidence,actor,responsible)
                VALUES('{oid}','PD01',2,425,400,'Synthetic fixture','{actor}','Synthetic');""")
            header=f"""INSERT INTO ad_order_partial_returns(order_id,credit,cost,restored_cost,reason,actor,responsible)
                VALUES('{oid}',425,200,0,'Synthetic','{actor}','Synthetic');"""
            line=f"""INSERT INTO ad_order_partial_lines(order_id,code,quantity,condition,credit,cost)
                VALUES('{oid}','PD01',1,'quarantine',425,200);"""
            for invalid in (header,header+line.replace(",425,200)",",424,200)"),header+line.replace(",425,200)",",425,199)"),header+line.replace(",1,'quarantine'",",3,'quarantine'"),header+line.replace("'quarantine'","'resale'")):
                bad=sp.run(['psql','-X','-v','ON_ERROR_STOP=1','-At','-d',db14,'-c','BEGIN; '+invalid+' COMMIT;'],env=env,stdout=sp.PIPE,stderr=sp.PIPE,timeout=30)
                self.assertNotEqual(bad.returncode,0)
                self.assertEqual(sql(db14,'SELECT count(*) FROM ad_order_partial_returns'),'0')
            sql(db14,'BEGIN; '+header+line+' COMMIT;')
            self.assertEqual(sql(db14,'SELECT credit FROM ad_order_partial_returns'),'425')
            self.assertEqual(sql(db14,"SELECT condition FROM ad_order_partial_lines"),'quarantine')
            print('MOD06 INVARIANTES 014: cinco rejeições com rollback e fechamento válido.',flush=True)
            p=fixture_backup()
            pg(['pg_dump','-Fc','-Z','6','-d','q05_source','-f',str(p/'artdecor3d.dump')])
            (p/'toc.txt').write_bytes(pg(['pg_restore','--list',str(p/'artdecor3d.dump')]).stdout)
            checksums(p)
            self.assertIn('R2 UPLOAD OK',self.run_script('oracle-r2-backup.sh','send'))
            obj=F/'remote'/(p.name+'.tar.age')
            # Remove a fonte sintética e sua cópia local; resgate apenas do objeto.
            pg(['dropdb','q05_source']);shutil.rmtree(p)
            recovered=F/'recovered.tar'
            execute(['age','-d','-i',str(F/'synthetic.agekey'),'-o',str(recovered),str(obj)])
            execute(['age-keygen','-o',str(F/'wrong.agekey')])
            bad=sp.run(['age','-d','-i',str(F/'wrong.agekey'),str(obj)],stdout=sp.DEVNULL,stderr=sp.PIPE,timeout=15)
            self.assertNotEqual(bad.returncode,0)
            tampered=F/'tampered.age';data=bytearray(obj.read_bytes());data[-1]^=1;tampered.write_bytes(data)
            bad=sp.run(['age','-d','-i',str(F/'synthetic.agekey'),str(tampered)],stdout=sp.DEVNULL,stderr=sp.PIPE,timeout=15)
            self.assertNotEqual(bad.returncode,0)
            dest=F/'files';dest.mkdir()
            code_run(extract,recovered,dest);code_run(verify,dest/'SHA256SUMS')
            execute(['sha256sum','-c','SHA256SUMS'],cwd=dest)
            for case in ('traversal','link','duplicate'):
                evil=F/(case+'.tar');outdir=F/(case+'-out');outdir.mkdir()
                with tarfile.open(evil,'w') as t:
                    names=list(FILES)+['SHA256SUMS']
                    if case=='traversal':names[-1]='../outside'
                    if case=='duplicate':names[-1]=names[0]
                    for name in names:
                        m=tarfile.TarInfo(name);m.size=1
                        if case=='link' and name==FILES[0]:m.type=tarfile.SYMTYPE;m.linkname='/etc/passwd';m.size=0;t.addfile(m)
                        else:t.addfile(m,BytesIO(b'x'))
                code_run(extract,evil,outdir,success=False)
                self.assertEqual(list(outdir.iterdir()),[])
            self.assertFalse((F/'outside').exists())
            valid=(dest/'SHA256SUMS').read_text()
            for invalid in (valid+valid.splitlines()[0]+'\n',valid.replace('toc.txt','../outside'),valid.splitlines()[0]+'\n'):
                (dest/'SHA256SUMS').write_text(invalid)
                code_run(verify,dest/'SHA256SUMS',success=False)
            (dest/'SHA256SUMS').write_text(valid)
            pg(['createdb','q05_restored'])
            pg(['pg_restore','--exit-on-error','--single-transaction','-d','q05_restored',str(dest/'artdecor3d.dump')])
            self.assertEqual(sql('q05_restored',"SELECT count(*) FROM ad_schema_migrations"),'13')
            self.assertEqual(sql('q05_restored',"SELECT count(*) FROM ad_products"),'4')
            self.assertEqual(sql('q05_restored',"SELECT count(*) FROM ad_users WHERE role='admin'"),'1')
            self.assertEqual(sql('q05_restored',"SELECT has_table_privilege('artdecor_app','ad_products','SELECT')"),'t')
            self.assertEqual(sql('q05_restored',"SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename IN ('ad_orders','ad_stock_events','ad_finance','ad_photos','ad_order_accounts','ad_order_receipts','ad_order_returns','ad_order_terms','ad_order_reconciliation')"),'9')
            pg(['createdb','q05_reject'])
            sql('q05_reject','CREATE TABLE ad_users(dummy integer)')
            bad=sp.run(['pg_restore','--exit-on-error','--single-transaction','-d','q05_reject',str(dest/'artdecor3d.dump')],env=env,stdout=sp.PIPE,stderr=sp.PIPE,timeout=30)
            self.assertNotEqual(bad.returncode,0)
            self.assertEqual(sql('q05_reject',"SELECT count(*) FROM pg_tables WHERE schemaname='public'"),'1')
            broken=F/'bad.dump';broken.write_bytes(b'not a PostgreSQL dump')
            bad=sp.run(['pg_restore','--list',str(broken)],stdout=sp.PIPE,stderr=sp.PIPE,timeout=15)
            self.assertNotEqual(bad.returncode,0)
            print('Q05 RESGATE SINTÉTICO OK — AGE real, tar/manifesto estrito, 13 SQLs, ACL, restauração e transação rejeitada.',flush=True)
        finally:
            try:
                if (pgdata/'postmaster.pid').exists():
                    execute(['gosu','postgres','pg_ctl','-D',str(pgdata),'-m','immediate','-w','stop'])
                self.assertFalse((pgdata/'postmaster.pid').exists())
            finally:
                for path in (F/'synthetic.agekey',F/'wrong.agekey'):path.unlink(missing_ok=True)
if __name__=='__main__':
    guard_lab()
    os.umask(0o077)
    fake=LAB/'qa/q05/fake.py';fake.chmod(0o755)
    for name in ('docker','curl','sleep'):
        path=Path('/usr/sbin')/name
        if path.exists() or path.is_symlink(): raise SystemExit('mock path already exists: '+str(path))
        path.symlink_to(fake)
    for name in ('artdecor3d-backup','artdecor3d-r2'):
        path=Path('/usr/local/sbin')/name
        path.parent.mkdir(parents=True,exist_ok=True);path.symlink_to(fake)
    path=Path('/usr/local/lib/artdecor3d/rclone');path.parent.mkdir(parents=True,exist_ok=True);path.symlink_to(fake)
    for script in sorted((LAB/'deploy').glob('*.sh')):execute(['/bin/bash','-n',str(script)])
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(ScriptTests)
    try:
        result=unittest.TextTestRunner(verbosity=2).run(suite)
    finally:
        for path in (F,B,C,S):
            if path.exists():shutil.rmtree(path)
    if not result.wasSuccessful():sys.exit(1)
    print('Q05.1 LABORATÓRIO APROVADO — scripts originais e dados sintéticos; nenhum acesso externo.',flush=True)
