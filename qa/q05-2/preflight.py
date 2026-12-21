"""Q05.2.2: validação OFFLINE de fixtures. Não autoriza operações reais."""
import json
import os
import stat
from pathlib import Path

ROOT = Path(__file__).resolve().parent
POLICY = {
    'mode': 'simulation-only', 'environment': 'q052-lab',
    'stack': 'artdecor-q052', 'app': 'artdecor-q052_app',
    'database': 'artdecor-q052_db', 'volume': 'artdecor-q052_pgdata',
    'networks': ['artdecor-q052_internal', 'artdecor-q052_proxy'],
    'bucket': 'artdecor-q052-synthetic',
    'origin': 'https://artdecor-q052.test',
    's3': 'https://storage.q052.test',
    'registry': 'registry.q052.test:5000', 'api': 'https://api.q052.test',
    'docker_host': 'unix:///var/run/docker.sock',
    'state_dir': '/var/lib/artdecor-q052', 'registration': False,
    'publication': False, 'production_access': False,
    'nodes': {'A': 'fixture-origin', 'B': 'fixture-recovery', 'C': 'fixture-storage'},
}
OBSERVED = {
    'mode': 'simulation-only', 'marker': 'q052-lab', 'node': 'fixture-origin',
    'role': 'A', 'cluster': 'fixture-swarm-a', 'other_cluster': 'fixture-swarm-b',
    'docker_host': 'unix:///var/run/docker.sock', 'architecture': 'arm64',
    'stack': 'artdecor-q052', 'service': 'artdecor-q052_db',
    'volume': 'artdecor-q052_pgdata',
    'networks': ['artdecor-q052_internal', 'artdecor-q052_proxy'],
    'public_ports': [], 'external_routes': [], 'external_mounts': [],
    'credential_origin': 'synthetic-only', 'credential_refs': ['fixture-db', 'fixture-s3'],
    'registry': 'registry.q052.test:5000', 'api': 'https://api.q052.test',
    's3': 'https://storage.q052.test', 'bucket': 'artdecor-q052-synthetic',
    'origin': 'https://artdecor-q052.test', 'egress_default_deny': True,
    'disk_encrypted': True, 'production_access': False,
}
BLOCK_ENV = frozenset({'DOCKER_HOST','DOCKER_CONTEXT','DOCKER_TLS_VERIFY','DOCKER_CERT_PATH',
    'DATABASE_URL','DATABASE_URL_FILE','ADMIN_DATABASE_URL','POSTGRES_PASSWORD',
    'AWS_ACCESS_KEY_ID','AWS_SECRET_ACCESS_KEY','AWS_SESSION_TOKEN','AWS_PROFILE',
    'RCLONE_CONFIG','RCLONE_CONFIG_PASS','AGE_SECRET_KEY','GITHUB_TOKEN','GH_TOKEN',
    'CLOUDFLARE_API_TOKEN','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY'})

class Rejected(ValueError):
    pass

def reject(code):
    raise Rejected(code)  # código fixo, nunca imprime valores de entrada

def strict_object(pairs):
    out = {}
    for key, value in pairs:
        if key in out: reject('E_JSON_DUPLICATE')
        out[key] = value
    return out

def load_fixture(path):
    # Apenas arquivos regulares, pequenos, sem symlinks finais; uso local de fixtures.
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, 'rb') as f:
            info = os.fstat(f.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_size > 16384:
                reject('E_FILE_TYPE_OR_SIZE')
            raw = f.read(16385)
            if len(raw) > 16384: reject('E_FILE_TYPE_OR_SIZE')
        return json.loads(raw, object_pairs_hook=strict_object,
                          parse_constant=lambda _: reject('E_JSON_CONSTANT'))
    except Rejected:
        raise
    except (OSError, ValueError, RecursionError):
        reject('E_FILE_OR_JSON')

def equal_typed(a, b):
    if type(a) is not type(b): return False
    if isinstance(b, dict):
        return a.keys() == b.keys() and all(equal_typed(a[k], v) for k,v in b.items())
    if isinstance(b, list):
        return len(a) == len(b) and all(equal_typed(x,y) for x,y in zip(a,b))
    return a == b

def validate(config, observation, env):
    if any(k.upper() in BLOCK_ENV or k.upper().startswith(('RCLONE_CONFIG_', 'OCI_CLI_', 'AWS_', 'AGE_', 'CLOUDFLARE_')) for k in env):
        reject('E_ENV_FORBIDDEN')
    if not equal_typed(config, POLICY): reject('E_POLICY_MISMATCH')
    # Snapshot deliberadamente fixo: nenhuma alegação sobre o host real.
    if not equal_typed(observation, OBSERVED): reject('E_OBSERVATION_MISMATCH')
    return 'SIMULATION_OK_NOT_AUTHORIZED_FOR_LIVE_USE'

def main():
    try:
        print(validate(load_fixture(ROOT/'lab-config.example.json'),
                       load_fixture(ROOT/'fixtures/observation.json'), os.environ))
        return 0
    except Rejected as e:
        print('BLOCKED:', e)
        return 2

if __name__ == '__main__':
    raise SystemExit(main())
