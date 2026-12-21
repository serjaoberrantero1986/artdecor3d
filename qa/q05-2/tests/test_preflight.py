import copy
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import preflight as p

class Guards(unittest.TestCase):
    def setUp(self):
        self.c = copy.deepcopy(p.POLICY)
        self.o = copy.deepcopy(p.OBSERVED)
    def check(self): return p.validate(self.c,self.o,{})
    def test_good_fixture(self): self.assertEqual(self.check(),'SIMULATION_OK_NOT_AUTHORIZED_FOR_LIVE_USE')
    def test_live_mode(self):
        self.c['mode']='live'; self.assertRaises(p.Rejected,self.check)
    def test_unknown_field(self):
        self.c['token']='synthetic-canary'; self.assertRaises(p.Rejected,self.check)
    def test_missing_field(self):
        del self.c['bucket']; self.assertRaises(p.Rejected,self.check)
    def test_bool_type(self):
        self.c['publication']=0; self.assertRaises(p.Rejected,self.check)
    def test_publication(self):
        self.c['publication']=True; self.assertRaises(p.Rejected,self.check)
    def test_wrong_origin(self):
        self.c['origin']='https://outside.example.test'; self.assertRaises(p.Rejected,self.check)
    def test_missing_marker(self):
        del self.o['marker']; self.assertRaises(p.Rejected,self.check)
    def test_host(self):
        self.o['node']='unknown'; self.assertRaises(p.Rejected,self.check)
    def test_remote_docker(self):
        self.o['docker_host']='tcp://outside.example.test:2376'; self.assertRaises(p.Rejected,self.check)
    def test_same_cluster(self):
        self.o['other_cluster']=self.o['cluster']; self.assertRaises(p.Rejected,self.check)
    def test_volume(self):
        self.o['volume']='other_pgdata'; self.assertRaises(p.Rejected,self.check)
    def test_service(self):
        self.o['service']='other_db'; self.assertRaises(p.Rejected,self.check)
    def test_network(self):
        self.o['networks'].append('other'); self.assertRaises(p.Rejected,self.check)
    def test_ports(self):
        self.o['public_ports']=[5432]; self.assertRaises(p.Rejected,self.check)
    def test_routes(self):
        self.o['external_routes']=['0.0.0.0/0']; self.assertRaises(p.Rejected,self.check)
    def test_mounts(self):
        self.o['external_mounts']=['/example']; self.assertRaises(p.Rejected,self.check)
    def test_credential_ref(self):
        self.o['credential_refs'].append('unknown'); self.assertRaises(p.Rejected,self.check)
    def test_credential_origin(self):
        self.o['credential_origin']='unknown'; self.assertRaises(p.Rejected,self.check)
    def test_bucket(self):
        self.o['bucket']='unknown'; self.assertRaises(p.Rejected,self.check)
    def test_registry(self):
        self.o['registry']='outside.example.test'; self.assertRaises(p.Rejected,self.check)
    def test_api(self):
        self.o['api']='https://outside.example.test'; self.assertRaises(p.Rejected,self.check)
    def test_s3(self):
        self.o['s3']='https://outside.example.test'; self.assertRaises(p.Rejected,self.check)
    def test_egress(self):
        self.o['egress_default_deny']=False; self.assertRaises(p.Rejected,self.check)
    def test_disk(self):
        self.o['disk_encrypted']=False; self.assertRaises(p.Rejected,self.check)
    def test_arch(self):
        self.o['architecture']='amd64'; self.assertRaises(p.Rejected,self.check)
    def test_environment(self):
        for k in ['DOCKER_HOST','DATABASE_URL','AWS_PROFILE','GH_TOKEN','RCLONE_CONFIG_TEST','https_proxy','AGE_OTHER']:
            with self.subTest(k=k):
                with self.assertRaisesRegex(p.Rejected,'^E_ENV_FORBIDDEN$'):
                    p.validate(self.c,self.o,{k:'synthetic-canary'})
    def test_json_duplicate(self):
        with tempfile.TemporaryDirectory() as t:
            f=Path(t)/'input'; f.write_text('{"mode":1,"mode":2}')
            self.assertRaisesRegex(p.Rejected,'E_JSON_DUPLICATE',p.load_fixture,f)
    def test_json_invalid(self):
        with tempfile.TemporaryDirectory() as t:
            f=Path(t)/'input'; f.write_text('{')
            self.assertRaises(p.Rejected,p.load_fixture,f)
    def test_symlink(self):
        with tempfile.TemporaryDirectory() as t:
            f=Path(t)/'input'; f.write_text('{}'); s=Path(t)/'link'; s.symlink_to(f)
            self.assertRaises(p.Rejected,p.load_fixture,s)
    def test_large_file(self):
        with tempfile.TemporaryDirectory() as t:
            f=Path(t)/'input'; f.write_bytes(b' '*16385)
            self.assertRaises(p.Rejected,p.load_fixture,f)
    def test_fifo(self):
        with tempfile.TemporaryDirectory() as t:
            f=Path(t)/'fifo'; os.mkfifo(f)
            self.assertRaises(p.Rejected,p.load_fixture,f)
    def test_cli_good(self):
        r=subprocess.run([sys.executable,'-I','-B',str(p.ROOT/'preflight.py')],env={},capture_output=True,text=True)
        self.assertEqual(r.returncode,0); self.assertIn('NOT_AUTHORIZED_FOR_LIVE_USE',r.stdout)
    def test_cli_reject_no_secret_echo(self):
        r=subprocess.run([sys.executable,'-I','-B',str(p.ROOT/'preflight.py')],env={'GH_TOKEN':'synthetic-canary'},capture_output=True,text=True)
        self.assertEqual(r.returncode,2); self.assertNotIn('synthetic-canary',r.stdout+r.stderr)
    def test_cleanup_blocked(self):
        r=subprocess.run(['/bin/sh',str(p.ROOT/'cleanup.sh')],env={},capture_output=True,text=True)
        self.assertEqual(r.returncode,2)
    def test_fixture_no_real_data(self):
        f=json.loads((p.ROOT/'fixtures/catalog.json').read_text()); self.assertIs(f['synthetic_only'],True)
        self.assertEqual(len(f['products']),4); self.assertEqual(f['expected_migrations'],12)
        self.assertTrue(all(x['email'].endswith('.test') for x in f['accounts']))

if __name__=='__main__': unittest.main()
