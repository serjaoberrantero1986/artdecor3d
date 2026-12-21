import copy
import os
import unittest
from pathlib import Path
from unittest.mock import patch
import adapters as a
import guard as g

class GuardTests(unittest.TestCase):
    def setUp(self):
        self.expected = dict(host='q052-origin', arch='aarch64', machine_sha256='a'*64, boot_sha256='b'*64, netns=1)
        self.obs = dict(self.expected, interfaces=['lo'], nonloopback_route=False, docker_socket=False)

    def test_ok_offline_only(self):
        self.assertEqual(g.check(self.obs, self.expected, {}), 'OFFLINE_PREFLIGHT_ONLY_NO_LIVE_AUTHORIZATION')

    def test_identity(self):
        for key, val in [('host','other'), ('arch','x86_64'), ('machine_sha256','c'*64), ('boot_sha256','c'*64), ('netns',2)]:
            with self.subTest(key=key), self.assertRaises(g.Blocked):
                g.check(dict(self.obs, **{key:val}), self.expected, {})

    def test_network(self):
        for key, val in [('interfaces',['lo','eth0']), ('nonloopback_route',True), ('docker_socket',True), ('nonloopback_route',0)]:
            with self.subTest(key=key), self.assertRaises(g.Blocked):
                g.check(dict(self.obs, **{key:val}), self.expected, {})

    def test_environment(self):
        for key in ['DOCKER_HOST','PGHOST','AWS_PROFILE','gh_token','https_proxy']:
            with self.subTest(key=key), self.assertRaisesRegex(g.Blocked,'E_ENV'):
                g.check(self.obs, self.expected, {key:'synthetic'})

    def test_unexpected_keys(self):
        with self.assertRaises(g.Blocked): g.check(dict(self.obs, extra=True), self.expected, {})

    def test_missing_key(self):
        del self.obs['host']
        with self.assertRaises(g.Blocked): g.check(self.obs, self.expected, {})

    def test_policy_path(self):
        with self.assertRaises(g.Blocked): g.read_expected('/tmp/fixture.json')

    def test_collect_real_readonly(self):
        obs = g.collect()
        self.assertEqual(len(obs['machine_sha256']),64)
        self.assertEqual(len(obs['boot_sha256']),64)
        self.assertIsInstance(obs['interfaces'],list)

    def test_cli_fail_closed(self):
        with patch.object(g,'read_expected',side_effect=g.Blocked('test')):
            self.assertEqual(g.main(),2)

class AdapterTests(unittest.TestCase):
    def test_independent_recovery(self):
        with a.LocalLab() as lab:
            d=lab.backup(); lab.send(d)
            (lab.root/'origin'/'backup.json').unlink()
            self.assertEqual(lab.recover(d),a.FIXTURE)
            self.assertFalse((lab.root/'origin'/'backup.json').exists())

    def test_idempotent(self):
        with a.LocalLab() as lab:
            d=lab.backup(); lab.send(d); lab.send(d)
            self.assertEqual(lab.backup(),d)

    def test_wrong_digest(self):
        with a.LocalLab() as lab:
            lab.backup()
            with self.assertRaises(a.Rejected): lab.send('0'*64)
            self.assertFalse((lab.root/'storage'/'backup.json').exists())

    def test_corruption(self):
        with a.LocalLab() as lab:
            d=lab.backup(); lab.send(d)
            (lab.root/'storage'/'backup.json').write_bytes(b'invalid')
            with self.assertRaises(a.Rejected): lab.recover(d)
            self.assertFalse((lab.root/'recovery'/'restored.json').exists())

    def test_no_overwrite(self):
        with a.LocalLab() as lab:
            d=lab.backup(); lab.send(d); lab.recover(d)
            with self.assertRaises(FileExistsError): lab.recover(d)

    def test_storage_failure_blocks_promotion(self):
        with a.LocalLab() as lab, patch.object(lab,'send',side_effect=OSError('fixture')):
            with self.assertRaises(OSError): lab.promote('fixture-v2','healthy')
            self.assertEqual(lab.current,'fixture-v1'); self.assertIsNone(lab.pending)

    def test_success(self):
        with a.LocalLab() as lab:
            self.assertEqual(lab.promote('fixture-v2','healthy'),'PROMOTED_MODEL')
            self.assertEqual(lab.current,'fixture-v2'); self.assertIsNone(lab.pending)

    def test_rollback(self):
        with a.LocalLab() as lab:
            self.assertEqual(lab.promote('fixture-v2','rollback'),'ROLLED_BACK_MODEL')
            self.assertEqual(lab.current,'fixture-v1'); self.assertIsNone(lab.pending)
            with self.assertRaises(a.Rejected): lab.promote('fixture-v2','healthy')

    def test_pending(self):
        with a.LocalLab() as lab:
            lab.promote('fixture-v2','rollback_failed')
            self.assertEqual(lab.pending,'fixture-v2')
            with self.assertRaises(a.Rejected): lab.promote('fixture-v2','healthy')

    def test_noop(self):
        with a.LocalLab() as lab:
            self.assertEqual(lab.promote('fixture-v1','healthy'),'NOOP')
            self.assertFalse((lab.root/'origin'/'backup.json').exists())

    def test_invalid_candidate(self):
        with a.LocalLab() as lab:
            with self.assertRaises(a.Rejected): lab.promote('unknown','healthy')

    def test_cleanup(self):
        with a.LocalLab() as lab: root=lab.root; lab.backup()
        self.assertFalse(root.exists())

if __name__ == '__main__': unittest.main()
