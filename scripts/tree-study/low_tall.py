"""Study only (#1280): what Low would need to keep the tallest tenth of each row's trees (expanded_canopy.py keeps the widest crown per 32 m cell)."""
import json, glob, math
rows = {}
for f in sorted(glob.glob("web/public/data/scene/square-board/*/context.json")):
    c = json.load(open(f)); T = c["trees"]; low = c.get("treeLowCount")
    if low is None: continue
    n = round(len(T) * .1); order = sorted(range(len(T)), key=lambda i: (-T[i][2], -T[i][3])); tall = order[:n]; miss = [i for i in tall if i >= low]
    cell = lambda t: (math.floor(t[0] / 32), math.floor(t[1] / 32)); by = {}
    for i in range(low): by[cell(T[i])] = i
    # A swap keeps the count: the tallest crown of a cell takes the widest one's place, where that one is not itself among the tallest.
    top = {}
    for i in tall: top.setdefault(cell(T[i]), i)
    T10 = set(tall); swap = sum(i >= low and by.get(k) not in T10 for k, i in top.items()); left = len(miss) - swap
    rows[f.split("/")[-2]] = (len(T), low, n, len(miss), swap, left)
print("| Row | Trees | On Low | Tallest tenth | Missing on Low | Kept by swapping | Need adding |"); print("|---|---:|---:|---:|---:|---:|---:|")
live = [k for k in rows if not k.startswith("east-") and k not in ("r16", "summerhill-north")]
for k, r in rows.items(): print("|", k, "|", " | ".join(map(str, r)), "|")
for name, ks in (("rows City loads today", live), ("every row", list(rows))): print("|", name, "|", " | ".join(str(sum(rows[k][i] for k in ks)) for i in range(6)), "|")
