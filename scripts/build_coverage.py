"""Rebuild the offline map and conservative ZIP index from the two Census downloads."""
import csv
import json
import math
import struct
import sys
from pathlib import Path
from zipfile import ZipFile

states = {"09": ("CT", "#226851"), "25": ("MA", "#114337"), "44": ("RI", "#91c861")}
areas = {}
with open(sys.argv[2], encoding="utf-8-sig") as data:
    for row in csv.DictReader(data, delimiter="|"):
        if row["GEOID_ZCTA5_20"] and int(row["AREALAND_PART"] or 0):
            areas.setdefault(row["GEOID_ZCTA5_20"], set()).add(row["GEOID_COUNTY_20"][:2])
index = {code: sorted(z for z, parts in areas.items() if parts == {fips})
         for fips, (code, _) in states.items()}
for key, items in index.items():
    print(key, len(items))
    assert len(items) > 40 and all(len(z) == 5 and z.isdigit() for z in items)
Path("src/cms/zips.json").write_text(json.dumps(index, separators=(",", ":"))+"\n", encoding="ascii",newline="\n")

def simplify(points):
    if len(points) < 3:
        return points
    (x, y), (u, v) = points[0], points[-1]
    length = math.hypot(u-x, v-y)
    distance, i = max(((abs((v-y)*(a-x)-(u-x)*(b-y))/length if length else math.hypot(a-x,b-y)), i)
                      for i,(a,b) in enumerate(points))
    if distance <= 0.52:
        return [points[0], points[-1]]
    return simplify(points[:i+1])[:-1]+simplify(points[i:])

with ZipFile(sys.argv[1]) as archive:
    prefix = "cb_2024_us_state_500k."
    db = archive.read(prefix+"dbf")
    shp = archive.read(prefix+"shp")
header, stride = struct.unpack_from("<HH", db, 8)
pos = 100
paths = {}
while pos < len(shp):
    record, words = struct.unpack_from(">ii", shp, pos)
    off = header+(record-1)*stride+1
    fips = db[off:off+2].decode("ascii")
    start = pos+8
    pos = start+words*2
    if fips not in states:
        continue
    count, size = struct.unpack_from("<ii",shp,start+36)
    indices = [*struct.unpack_from("<"+"i"*count,shp,start+44),size]
    coords = struct.iter_unpack("<dd",shp[start+44+4*count:start+44+4*count+16*size])
    points = [((lon+73.65)*148,(43.02-lat)*200) for lon,lat in coords]
    print(fips, [round(fn(v)) for v in zip(*points) for fn in (min,max)])
    paths[fips] = ""
    for a,b in zip(indices,indices[1:]):
        ring = simplify(points[a:b])
        if len(ring) < 4:
            continue
        paths[fips] += "M"+" ".join(f"{x:.1f},{y:.1f}" for x,y in ring[:-1])+"Z"
assert paths.keys()==states.keys()
xml = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-38 0 680 435" role="img"><title>Cleanbury serves all of Connecticut, Massachusetts and Rhode Island</title>']
for fips, (_, color) in states.items():
    xml.append(f'<path fill="{color}" fill-rule="evenodd" stroke="#f7faf4" stroke-width="1.6" stroke-linejoin="round" d="{paths[fips]}"/>')
xml.append('''<g font-family="Arial,sans-serif" font-size="29" font-weight="700" fill="white" text-anchor="middle">
<text x="240" y="145">Massachusetts</text>
<text x="144" y="290">Connecticut</text>
<path fill="none" stroke="#10392e" stroke-width="3" d="M306 255L375 391H395"/>
<circle cx="306" cy="255" r="5" fill="#10392e"/>
<text x="400" y="401" fill="#10392e" text-anchor="start">Rhode Island</text></g></svg>''')
Path("assets/coverage.svg").write_text("\n".join(xml)+"\n",encoding="ascii",newline="\n")
