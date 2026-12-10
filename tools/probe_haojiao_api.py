"""Small read-only protocol probe. No cookies/tokens; fixed public detail samples.

Usage: python3 probe_haojiao_api.py --bundle path/to/public-app.js --out work/api-results
Requires Python 3 and openssl. Reads protocol constants from the supplied public
website bundle; does not store those constants in this script. This is a research
probe, not a licensed production integration or a crawler.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import secrets
import subprocess
import time
import urllib.error
import urllib.request

CASES = {
    "team": ("/api/v1/team/base", "team_id", "1dcrEchr3gawICgu"),
    "player": ("/api/v1/player/base", "player_id", "rYivH2wSFKWYTIPj"),
    "tournament": ("/api/v1/tournament/base", "tournament_id", "aJ2a9NTGusnpq6cm"),
    "match": ("/api/v1/match/battle_detail", "match_id", "y2SNJJJmRwwrlTg7"),
}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--cases", nargs="+", choices=list(CASES), default=list(CASES))
    args = parser.parse_args()
    source = Path(args.bundle).read_text()
    def extract(pattern):
        m = re.search(pattern, source)
        if not m:
            raise RuntimeError("Public bundle format changed; review before retrying")
        return m.group(1)
    signing_value = extract(r'SHA1\(""\.concat\("([^"\n]+)"\)\.concat\(t\)\.concat\(e\)\)')
    response_key = extract(r'AES.decrypt\(e,u.enc.Utf8.parse\("([^"]+)"\)').encode()
    version = extract(r'815:function\(e\).*?"version":"([^"]+)"')
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    opener = urllib.request.build_opener()
    summaries = []
    for name in args.cases:
        endpoint, param, entity_id = CASES[name]
        stamp = str(int(time.time() * 1000))
        nonce = secrets.token_hex(5)
        headers = {
            "Accept": "application/json", "x-hj-os": "web",
            "x-hj-timestamp": stamp, "x-hj-nonce": nonce,
            "x-hj-version": version,
            "x-hj-sign": hashlib.sha1((signing_value + nonce + stamp).encode()).hexdigest(),
        }
        url = "https://api.haojiao.cc/wiki" + endpoint + "?" + param + "=" + entity_id
        result = {"case": name, "method": "GET", "url": url}
        try:
            with opener.open(urllib.request.Request(url, headers=headers), timeout=20) as response:
                raw = response.read()
                result.update(http_status=response.status, content_type=response.headers.get("Content-Type"))
            if "text/plain" in (result["content_type"] or ""):
                raw = subprocess.run(
                    ["openssl", "enc", "-d", "-aes-" + str(len(response_key)*8) + "-cbc",
                     "-K", response_key.hex(), "-iv", response_key[:16].hex()],
                    input=base64.b64decode(raw), capture_output=True, check=True,
                ).stdout
            data = json.loads(raw)
            result["business_code"] = data.get("code")
            payload = data.get("data")
            result["data_fields"] = list(payload) if isinstance(payload, dict) else type(payload).__name__
            (out / (name + ".json")).write_text(json.dumps(data, ensure_ascii=False, indent=2))
        except urllib.error.HTTPError as error:
            result["http_status"] = error.code
            result["error"] = "HTTP request rejected; no retry or credential escalation"
        except Exception as error:
            result["error"] = type(error).__name__
        summaries.append(result)
        print(json.dumps(result, ensure_ascii=False))
    (out / "summary.json").write_text(json.dumps(summaries, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
