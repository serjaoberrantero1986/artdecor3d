"""Fixed synthetic fixture inventory. No network or resource mutation."""
import json
import sys
from pathlib import Path
from datetime import date, timedelta

EXPECTED = {
  "mode": "github-hosted-disposable-only",
  "branch": "test/q05-2-laboratorio-v0.8.6",
  "database": "artdecor3d_dev",
  "db_endpoint": "127.0.0.1:55432",
  "app_origin": "http://localhost:3000",
  "storage": "private-docker-network",
  "bucket": "artdecor-q052-synthetic",
  "fixture_date": "2026-12-21",
  "retention_days": 7,
  "objects": [
    "backups/2026-12-01.age",
    "backups/2026-12-20.age",
    "backups/2026-12-21.age",
    "keep/sentinel"
  ],
  "cloud_provisioning": False,
  "production_access": False
}
def reject():
    raise ValueError("Q052-D policy mismatch")

def strict_object(pairs):
    result = {}
    for k,v in pairs:
        if k in result:
            reject()
        result[k]=v
    return result

def load(path):
    with Path(path).open(encoding="utf8") as f:
        return json.load(f, object_pairs_hook=strict_object)

def eligible(keys, after=False):
    expected=set(EXPECTED["objects"])
    cutoff=date.fromisoformat(EXPECTED["fixture_date"])-timedelta(days=EXPECTED["retention_days"])
    old={k for k in expected if k.startswith("backups/") and date.fromisoformat(k[8:-4])<cutoff}
    if len(keys)!=len(set(keys)) or set(keys)!=(expected-old if after else expected):
        reject()
    return [] if after else sorted(old)

def main():
    cfg=load(Path(__file__).with_name("lab-config.json"))
    if json.dumps(cfg,sort_keys=True)!=json.dumps(EXPECTED,sort_keys=True):
        reject()
    if len(sys.argv)==1:
        print("Q052-D CONFIG: fixed synthetic inventory validated")
        return
    if len(sys.argv) not in (2,3) or (len(sys.argv)==3 and sys.argv[2]!="after"):
        reject()
    doc=load(sys.argv[1])
    if doc.get("IsTruncated") is not False:
        reject()
    keys=[item["Key"] for item in doc["Contents"]]
    for k in eligible(keys,len(sys.argv)==3):
        print(k)

if __name__=="__main__":
    main()
