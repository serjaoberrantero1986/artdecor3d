"""Read-only host preflight. Never grants permission for live operations."""
import hashlib
import os
import platform
import socket
import stat
from pathlib import Path

class Blocked(RuntimeError):
    pass

FORBIDDEN = ('DOCKER_', 'AWS_', 'OCI_', 'RCLONE_', 'AGE_', 'CLOUDFLARE_', 'PG', 'DATABASE_', 'ADMIN_DATABASE_', 'GITHUB_TOKEN', 'GH_TOKEN', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY')


def collect():
    """Read local kernel/identity files only; no daemon, DNS or network calls."""
    try:
        machine = Path('/etc/machine-id').read_text().strip()
        boot = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
        if not machine or not boot:
            raise Blocked('E_IDENTITY')
        interfaces = sorted(p.name for p in Path('/sys/class/net').iterdir())
        routes4 = Path('/proc/net/route').read_text().splitlines()[1:]
        routes6 = Path('/proc/net/ipv6_route').read_text().splitlines()
        return {'host': socket.gethostname(), 'arch': platform.machine(),
                'machine_sha256': hashlib.sha256(machine.encode()).hexdigest(),
                'boot_sha256': hashlib.sha256(boot.encode()).hexdigest(),
                'netns': os.stat('/proc/self/ns/net').st_ino,
                'interfaces': interfaces,
                'nonloopback_route': any(r.split()[0] != 'lo' for r in routes4 if r.split()) or any(r.split()[-1] != 'lo' for r in routes6 if r.split()),
                'docker_socket': os.path.lexists('/var/run/docker.sock') or os.path.lexists('/run/docker.sock')}
    except (OSError, ValueError, IndexError):
        raise Blocked('E_COLLECT') from None


def check(observed, expected, env):
    if any(k.upper().startswith(FORBIDDEN) for k in env):
        raise Blocked('E_ENV')
    identity = ('host', 'arch', 'machine_sha256', 'boot_sha256', 'netns')
    if set(expected) != set(identity) or set(observed) != set(identity) | {'interfaces', 'nonloopback_route', 'docker_socket'}:
        raise Blocked('E_SHAPE')
    if any(type(observed[k]) is not type(expected[k]) or observed[k] != expected[k] for k in identity):
        raise Blocked('E_IDENTITY')
    if not observed['host'].startswith('q052-') or observed['arch'] not in ('aarch64', 'x86_64'):
        raise Blocked('E_HOST')
    for k in ('machine_sha256', 'boot_sha256'):
        if type(observed[k]) is not str or len(observed[k]) != 64 or any(c not in '0123456789abcdef' for c in observed[k]):
            raise Blocked('E_IDENTITY')
    if type(observed['netns']) is not int or observed['netns'] <= 0:
        raise Blocked('E_IDENTITY')
    if observed['interfaces'] != ['lo'] or observed['nonloopback_route'] is not False or observed['docker_socket'] is not False:
        raise Blocked('E_ISOLATION')
    return 'OFFLINE_PREFLIGHT_ONLY_NO_LIVE_AUTHORIZATION'


def read_expected(path):
    """Only for future isolated VM preflight; no caller-provided observations."""
    import json
    p = Path(path)
    if not p.is_absolute() or p.parent != Path('/etc/artdecor-q052'):
        raise Blocked('E_POLICY_PATH')
    for q in (p.parent, p):
        s = q.lstat()
        if s.st_uid != 0 or s.st_mode & 0o022 or stat.S_ISLNK(s.st_mode):
            raise Blocked('E_POLICY_PERMISSIONS')
    fd = os.open(p, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as f:
        st = os.fstat(f.fileno())
        if not stat.S_ISREG(st.st_mode) or st.st_uid != 0 or st.st_mode & 0o022:
            raise Blocked("E_POLICY_PERMISSIONS")
        data = f.read(4097)
    if len(data) > 4096:
        raise Blocked("E_POLICY_SIZE")
    def unique(pairs):
        out = {}
        for key, value in pairs:
            if key in out:
                raise Blocked("E_POLICY_DUPLICATE")
            out[key] = value
        return out
    return json.loads(data, object_pairs_hook=unique)


def main():
    try:
        print(check(collect(), read_expected('/etc/artdecor-q052/offline-identity.json'), os.environ))
    except (Blocked, OSError, ValueError):
        print('BLOCKED: offline preflight not satisfied')
        return 2
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
