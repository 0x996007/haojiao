"""Download the public homepage app bundle into ignored work/; never print protocol values."""
import json
import re
import urllib.request
from pathlib import Path
from urllib.parse import urljoin, urlparse

root = Path(__file__).resolve().parents[1] / 'work' / 'upstream'
root.mkdir(parents=True, exist_ok=True)
home = 'https://web.haojiao.cc/'
with urllib.request.urlopen(home, timeout=20) as response:
    html = response.read().decode()
scripts = [urljoin(home, u) for u in re.findall(r'<script[^>]+src=["\']([^"\']+)', html)]
app = next(u for u in scripts if '/app.' in u and urlparse(u).netloc == 'web.haojiao.cc')
with urllib.request.urlopen(app, timeout=30) as response:
    data = response.read()
(root / 'app.js').write_bytes(data)
(root / 'source.json').write_text(json.dumps({'homepage': home, 'bundle': app, 'bytes': len(data)}, indent=2))
print(json.dumps({'bundle': app, 'bytes': len(data), 'saved': 'work/upstream/app.js'}))
