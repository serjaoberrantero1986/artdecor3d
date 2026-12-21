"""Executable local synthetic adapters; no Docker, DB, AGE or S3 clients."""
import hashlib
import json
import os
import tempfile
from pathlib import Path

class Rejected(RuntimeError):
    pass

FIXTURE = {'synthetic_only': True, 'products': [1000, 2000, 3000, 4000], 'account': 'admin@example.test', 'migrations': 12}
PAYLOAD = (json.dumps(FIXTURE, sort_keys=True, separators=(',', ':')) + '\n').encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify(data, expected):
    if not isinstance(data, bytes) or data != PAYLOAD or digest(data) != expected:
        raise Rejected('E_INTEGRITY')
    return data


class LocalLab:
    """Paths created internally; no external path, URL or credential accepted."""
    def __enter__(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='artdecor-q052-')
        self.root = Path(self.tmp.name)
        for name in ('origin', 'storage', 'recovery'):
            (self.root / name).mkdir(mode=0o700)
        self.current, self.pending, self.failed = 'fixture-v1', None, None
        return self

    def __exit__(self, *exc):
        self.tmp.cleanup()

    def backup(self):
        dest = self.root / 'origin' / 'backup.json'
        if not dest.exists():
            self._write(dest, PAYLOAD)
        verify(dest.read_bytes(), digest(PAYLOAD))
        return digest(PAYLOAD)

    @staticmethod
    def _write(path, data):
        # Exclusive creation, fsync and no overwrite; internal disposable paths only.
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())

    def send(self, expected):
        data = verify((self.root / 'origin' / 'backup.json').read_bytes(), expected)
        dest = self.root / 'storage' / 'backup.json'
        try:
            self._write(dest, data)
        except FileExistsError:
            pass
        verify(dest.read_bytes(), expected)

    def recover(self, expected):
        data = verify((self.root / 'storage' / 'backup.json').read_bytes(), expected)
        self._write(self.root / 'recovery' / 'restored.json', data)
        return json.loads(data)

    def promote(self, candidate, outcome):
        """CD state transition model, not a Swarm update; no actual service calls."""
        if candidate not in ('fixture-v1', 'fixture-v2') or outcome not in ('healthy', 'rollback', 'rollback_failed'):
            raise Rejected('E_CANDIDATE')
        if self.pending is not None or self.failed == candidate:
            raise Rejected('E_STATE')
        if candidate == self.current:
            return 'NOOP'
        expected = self.backup()
        self.send(expected)
        self.pending = candidate
        if outcome == 'healthy':
            self.current, self.pending = candidate, None
            return 'PROMOTED_MODEL'
        self.failed = candidate
        if outcome == 'rollback':
            self.pending = None
            return 'ROLLED_BACK_MODEL'
        return 'MANUAL_REVIEW_MODEL'
