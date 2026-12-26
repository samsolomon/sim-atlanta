"""Study only (#1280): are two builds the same once hashed file names are masked? same-build.py A B"""
import re, sys, hashlib
from pathlib import Path
def load(root):
    root = Path(root); files = [p for p in root.rglob("*") if p.is_file()]
    hashed = {p.name: re.sub(r"-[\w-]{8}(\.\w+)$", r"-HASH\1", p.name) for p in files if p.parent.name == "assets"}
    out = {}
    for p in files:
        data = p.read_bytes()
        if p.suffix in (".js", ".html", ".css"):
            for a, b in hashed.items(): data = data.replace(a.encode(), b.encode())
        out.setdefault(str(p.relative_to(root).parent / hashed.get(p.name, p.name)), []).append(data)
    return {k: sorted(v) for k, v in out.items()}
a, b = load(sys.argv[1]), load(sys.argv[2]); bad = 0
for k in sorted(a.keys() | b.keys()):
    if a.get(k) == b.get(k): continue
    bad += 1; print("DIFFERS", k)
    for x, y in zip(a.get(k, []), b.get(k, [])):
        i = next((i for i, (c, d) in enumerate(zip(x, y)) if c != d), min(len(x), len(y)))
        print("  sizes", len(x), len(y), "\n  A", x[max(0, i-80):i+120], "\n  B", y[max(0, i-80):i+120])
print(f"{len(a)} names, {bad} differ")
sys.exit(bad > 0)
