import hashlib
import subprocess
import re

m = __import__("oracle-m06-prepare")
old = subprocess.check_output(["git", "cat-file", "blob", m.OLD_BLOB]).decode()
cd = m.candidate_cd(old, m.expected_pub01(old),
    "2a58eb4551974db4eba5e2969681aebd615a7471", m.OLD_DIGEST,
    "sha256:7c5be61a1ec569b812326bae7a7cd0c556d4a8f286159f14822645d96d5f7171")
assert hashlib.sha256(cd.encode()).hexdigest() == "55a9cbcb0b2fa86d7e2c1c5b467948e831174997b63c20f3faa113d2d23f60c3"
fn = re.search(r"(?ms)^schema_state\(\)\{\n.*?^\}", cd)
assert fn
s = fn.group()
for a,b in [
    ('$(docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_db --filter status=running)', '$db'),
    ('timeout 20s docker exec', 'timeout 20s docker --host unix:///var/run/docker.sock exec'),
    ('-d artdecor3d ', '-d artdecor3d_dev '),
]:
    assert s.count(a) == 1
    s = s.replace(a,b)
print(s)
