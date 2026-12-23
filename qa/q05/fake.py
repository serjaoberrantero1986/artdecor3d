#!/usr/bin/python3
"""Simuladores estritos, apenas dentro do laboratório descartável."""
import base64
import json
import os
from pathlib import Path
import shutil
import sys
from urllib.parse import urlparse, parse_qs

assert Path('/.dockerenv').is_file() and Path('/lab/.q05-disposable').is_file()
assert os.environ.get('Q05_LAB') == 'synthetic-only'
assert not Path('/var/run/docker.sock').exists()
F=Path('/lab/fixture')
S=Path('/var/lib/artdecor3d-deploy')
REG='ghcr.io/serjaoberrantero1986/artdecor3d'
OLD=REG+'@sha256:'+'a'*64
NEW=REG+'@sha256:'+'b'*64
REV='c'*40
CID='d'*64
RESTORE='e'*64
REMOTE='artdecor-r2:artdecor3d-backups'
CASE=os.environ.get('Q05_CASE','ok')
cmd=Path(sys.argv[0]).name
a=sys.argv[1:]
def log(x):
    with (F/'events').open('a') as f: f.write(x+'\n')
def fail():
    raise SystemExit(1)
def unexpected():
    log('UNEXPECTED '+cmd+' '+repr(a))
    raise SystemExit(99)
def live():
    return (F/'live').read_text().strip()
def out(x):
    print(x)
    raise SystemExit(0)
def j(x):
    out(json.dumps(x))
def fmt():
    return a[a.index('--format')+1] if '--format' in a else ''
def spec():
    labels={'com.docker.stack.namespace':'artdecor3d','traefik.enable':'true',
            'traefik.swarm.network':'EducaProNet','traefik.http.routers.artdecor-preview.rule':'Host(\x60artdecor.educapro.site\x60)',
            'traefik.http.routers.artdecor-preview.tls':'true',
            'traefik.http.routers.artdecor-preview.middlewares':'artdecor-preview-headers,artdecor-preview-auth',
            'traefik.http.middlewares.artdecor-preview-auth.basicauth.users':'preview:$2synthetic'}
    if CASE.startswith('m06_'):
        labels['traefik.http.routers.artdecor-preview.middlewares']='artdecor-preview-headers'
        labels['traefik.http.middlewares.artdecor-preview-headers.headers.customresponseheaders.X-Robots-Tag']='bad' if CASE=='m06_noindex' else 'noindex, nofollow, noarchive'
    if CASE=='guard': labels['traefik.enable']='false'
    if CASE=='guard_after' and live()==NEW: labels['traefik.enable']='false'
    networks=[{'Target':'internal-fixture'},{'Target':'proxy-fixture'}]
    if CASE=='network': networks.append({'Target':'unexpected'})
    return [{'Spec':{'Name':'artdecor3d_app','Labels':labels,'Mode':{'Replicated':{'Replicas':1}},
        'TaskTemplate':{'Networks':networks,'ContainerSpec':{'Image':live(),
        'Env':['ALLOW_REGISTRATION=false','APP_ORIGIN=https://artdecor.educapro.site','DATABASE_URL_FILE=/run/secrets/database_url']+(['ALLOW_CHECKOUT=true'] if CASE=='m06_checkout' else []),
        'Secrets':[{'SecretName':'artdecor3d_app_database_url','File':{'Name':'database_url'}}]}}},'Endpoint':{}}]
if cmd=='sleep':
    if len(a)!=1: unexpected()
    sys.exit(0)
if cmd in ('artdecor3d-backup','artdecor3d-r2'):
    want='backup' if cmd.endswith('backup') else 'send'
    if a!=[want]: unexpected()
    log('local-backup' if want=='backup' else 'remote-backup')
    if CASE==('local_fail' if want=='backup' else 'remote_fail'): fail()
    sys.exit(0)
if cmd=='curl':
    url=a[-1]
    p=urlparse(url)
    if p.netloc=='artdecor.educapro.site':
        if p.path!='/': unexpected()
        log('https-probe')
        out(200 if CASE.startswith('m06_') or (CASE=='https_fail' and live()==NEW) else 401)
    if p.netloc!='api.github.com' or not p.path.startswith('/repos/serjaoberrantero1986/artdecor3d/'): unexpected()
    q=parse_qs(p.query)
    if p.path.endswith('/contents/deploy/oracle-release.json'):
        log('manifest')
        d={'revision':REV,'digest':NEW.split('@')[1]}
        if CASE in ('same','m06_same12','m06_same13'): d['digest']=OLD.split('@')[1]
        if CASE=='manifest': d['unexpected']=True
        if CASE=='bad_digest': d['digest']='sha256:invalid'
        raw=json.dumps(d).encode()
        j({'type':'file','encoding':'base64','size':len(raw),'content':base64.b64encode(raw).decode()})
    if '/actions/workflows/' in p.path:
        log('verify-ci')
        if q.get('head_sha')!=[REV] or q.get('branch')!=['deploy/oracle-v0.8.6'] or q.get('event')!=['push']: unexpected()
        j({'workflow_runs':[] if CASE=='ci' else [{'head_sha':REV,'conclusion':'success','head_branch':'deploy/oracle-v0.8.6'}]})
    if p.path.endswith('/contents/db'):
        log('schema')
        j([{'type':'file','path':f'db/{i:03d}.sql','sha':('2' if CASE in ('schema','m06_schema') and q.get('ref')==[REV] else '1')*40} for i in range(1,14 if CASE.startswith('m06_') and q.get('ref') in ([REV],['f'*40]) else 13)])
    if p.path.endswith('/contents/scripts/migrate.mjs'):
        j({'type':'file','path':'scripts/migrate.mjs','sha':('4' if CASE in ('migrator','m06_migrator') and q.get('ref')==[REV] else '3')*40})
    unexpected()
if cmd=='docker':
    if a[:2]==['service','inspect']:
        if a[2] not in ('artdecor3d_app','artdecor3d_db'): unexpected()
        if 'namespace' in fmt(): out('wrong' if CASE=='stack' else 'artdecor3d')
        if 'ContainerSpec.Image' in fmt(): out(live() if a[2]=='artdecor3d_app' else 'postgres:synthetic')
        if len(a)==3 and a[2]=='artdecor3d_app': j(spec())
        unexpected()
    if a[:2]==['network','inspect']:
        if a[2] not in ('artdecor3d_internal','EducaProNet'): unexpected()
        out('internal-fixture' if a[2]=='artdecor3d_internal' else 'proxy-fixture')
    if a[0]=='ps':
        out('' if CASE=='no_container' else CID)
    if a[0]=='inspect':
        if a[1]!=CID: unexpected()
        if 'Mounts' in fmt(): out('wrong-volume' if CASE=='volume' else 'artdecor3d_pgdata')
        if fmt()=='{{.Image}}': out('image-'+live().split(':')[-1])
        if 'Health.Status' in fmt(): out('unhealthy' if (CASE=='old_unhealthy' and live()==OLD) or (CASE in ('probe_fail','rollback_fail','m06_probe_fail') and live()==NEW) else 'healthy')
        unexpected()
    if a[:2]==['image','inspect']:
        if a[2]=='postgres:17.12-bookworm' and len(a)==3:
            if CASE=='restore_image': fail()
            sys.exit(0)
        if a[2] not in (OLD,NEW): unexpected()
        if fmt()=='{{.Id}}': out('image-'+a[2].split(':')[-1])
        if 'Architecture' in fmt(): out('amd64 linux' if CASE=='arch' else 'arm64 linux')
        if 'image.revision' in fmt(): out('wrong' if CASE=='revision' else REV)
        if 'image.source' in fmt(): out('wrong' if CASE=='source' else 'https://github.com/serjaoberrantero1986/artdecor3d')
        if 'Config.User' in fmt(): out('root' if CASE=='root_user' else 'node')
        unexpected()
    if a[0]=='pull':
        if a!=['pull',NEW]: unexpected()
        log('pull')
        if CASE=='pull_fail': fail()
        sys.exit(0)
    if a[:2]==['service','update']:
        if a[-1]!='artdecor3d_app' or '--image' not in a or '--update-failure-action' not in a or a[a.index('--update-failure-action')+1]!='rollback': unexpected()
        target=a[a.index('--image')+1]
        if target not in (OLD,NEW) or not (S/'pending').exists(): unexpected()
        if target==NEW:
            if (F/'events').read_text().splitlines()[-2:]!=['local-backup','remote-backup']: unexpected()
            log('update-new')
            if CASE=='native_rollback': fail()
            (F/'live').write_text(NEW+'\n')
            if CASE=='update_fail': fail()
        else:
            log('update-old')
            if CASE=='rollback_fail': fail()
            (F/'live').write_text(OLD+'\n')
        sys.exit(0)
    if a[0]=='run':
        if '--network' not in a or a[a.index('--network')+1]!='none' or '--rm' not in a or '--pull=never' not in a or any(x in a for x in ('--privileged','--mount','-v','-p','--publish')) or a[-1]!='postgres:17.12-bookworm': unexpected()
        log('restore-start')
        (F/'restore-running').touch()
        out(RESTORE)
    if a[0]=='stop':
        if a!=['stop','-t','10',RESTORE]: unexpected()
        log('restore-stop')
        (F/'restore-running').unlink(missing_ok=True)
        out(RESTORE)
    if a[0]=='exec':
        args=a[1:]
        if CASE.startswith('m06_') and args[:2]==['-i','-e'] and args[2].startswith('PGOPTIONS='):
            if args[3]!=CID or args[4]!='psql' or 'ARTDECOR_M06_STATE' not in sys.stdin.read(): unexpected()
            log('schema-state')
            out('invalid' if CASE=='m06_invalid' else '12' if CASE in ('m06_12','m06_same12') else '13')
        if args[0]=='-i': args=args[1:]
        cid,operation,*opts=args
        if cid==CID:
            if operation=='node':
                log('node-probe')
                if CASE=='node_probe_fail' and live()==NEW: fail()
                sys.exit(0)
            if operation=='psql' and 'SELECT current_database()' in ' '.join(opts): out('wrong:owner' if CASE=='identity' else 'artdecor3d:artdecor_owner')
            if operation=='pg_dump':
                log('dump')
                if CASE=='dump_fail':
                    sys.stdout.write('partial')
                    fail()
                if CASE!='empty_dump': sys.stdout.write('synthetic dump, never production\n')
                sys.exit(0)
            if operation=='pg_restore':
                sys.stdin.buffer.read()
                if '--list' in opts:
                    log('toc')
                    if CASE=='toc_fail': fail()
                    out('synthetic TOC')
                if '--file=/dev/null' in opts:
                    log('dump-read')
                    if CASE=='dump_read_fail': fail()
                    sys.exit(0)
        if cid==RESTORE:
            if operation=='pg_isready':
                if CASE=='not_ready': fail()
                sys.exit(0)
            if operation=='pg_restore':
                sys.stdin.buffer.read()
                log('restore')
                if CASE=='restore_fail': fail()
                sys.exit(0)
            if operation=='psql':
                if '>=12' in ' '.join(opts): out('f' if CASE=='structure' else 't')
                sys.exit(0)
        unexpected()
    unexpected()
if cmd=='rclone':
    prefix=['--config','/etc/artdecor3d/backup/rclone.conf','--contimeout','15s','--timeout','2m','--retries','3']
    if a[:len(prefix)]!=prefix: unexpected()
    op,*opts=a[len(prefix):]
    def remote_path(value):
        if not value.startswith(REMOTE+'/'): unexpected()
        name=value[len(REMOTE)+1:]
        if '/' in name or name in ('','.','..'): unexpected()
        return F/'remote'/name
    if op=='size' and opts==[REMOTE,'--json']:
        log('r2-size')
        j({'bytes':8000000000 if CASE=='capacity' else sum(p.stat().st_size for p in (F/'remote').iterdir())})
    if op=='copyto' and len(opts)==3 and opts[0]=='--immutable':
        log('r2-copy')
        if CASE=='upload_fail': fail()
        src=Path(opts[1]); dest=remote_path(opts[2])
        if not src.is_file() or not src.is_relative_to('/var/backups/artdecor3d'): unexpected()
        if dest.exists() and dest.read_bytes()!=src.read_bytes(): fail()
        shutil.copyfile(src,dest)
        sys.exit(0)
    if op=='cat' and len(opts)==1:
        log('r2-cat')
        data=remote_path(opts[0]).read_bytes()
        sys.stdout.buffer.write(data+b'corrupt' if CASE=='remote_hash' else data)
        sys.exit(0)
    if op=='lsf' and opts==['--files-only','--max-depth','1',REMOTE]:
        log('r2-list')
        out('\n'.join(p.name for p in sorted((F/'remote').iterdir()) if CASE!='missing_listing' or p.name.startswith('backup-2000')))
    if op=='deletefile' and len(opts)==1:
        p=remote_path(opts[0])
        log('r2-delete '+p.name)
        p.unlink()
        sys.exit(0)
    unexpected()
unexpected()
