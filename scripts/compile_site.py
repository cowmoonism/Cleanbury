"""Compile trusted reviewed markup only. Editors supply no elements or attributes."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re


class Layout(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.root = {"tag":"root","children": []}
        self.stack = [self.root]
        self.feed(source)
        self.close()
        assert self.stack == [self.root]

    def handle_starttag(self, name, attrs):
        item = dict(tag=name, props=dict(attrs), children=[])
        self.stack[-1]["children"].append(item)
        if name not in ("br", "img", "meta", "link", "input"):
            self.stack.append(item)

    def handle_endtag(self, name):
        if name not in ("br", "img", "meta", "link", "input"):
            assert self.stack.pop()["tag"] == name
    def handle_data(self, data):
        self.stack[-1]["children"].append(data)


def elements(item):
    if isinstance(item, dict):
        yield item
        for child in item["children"]:
            yield from elements(child)


def plain(item):
    return "".join(plain(e) for e in item["children"]) if isinstance(item, dict) else item


def first(item, tag):
    return next(n for n in elements(item) if n["tag"] == tag)


manifest = json.loads(Path("docs/foundation-baseline.json").read_text())["files"]
pages = {f[:-5]: first(Layout(Path(f).read_text(encoding="utf8")).root, "html")
         for f in sorted(manifest) if f.endswith(".html")}
assert len(pages) == 30
codes = "duct dryer chimney fresh-home hvac other residential-duct commercial-duct sanitize deodorize duct-repair deep dryer-repair dryer-install bird-guard inspection chimney-repair fireplace camera cap waterproof uv blower coil filter".split()
names = [plain(x) for x in elements(pages["index"]) if x["tag"] == "option"][1:]
lookup = dict(zip(names, codes, strict=True))
services = {k: lookup[plain(first(page, "h1"))] for k, page in pages.items()
            if plain(first(page, "h1")) in lookup}
assert len(services) == 24
records = {}
promo = records["Promotions/discount"] = dict(name="10% OFF", active="yes", starts="", ends="",
    eligibility="New customers, senior citizens, military members and veterans", description="")
records["Business Settings/company"] = dict(company="Cleanbury Professional Cleaning Services",
    established="2022", timezone="America/New_York", phone="(860) 854-3909",
    email="CleanburyCleaning@gmail.com", street="2389 Main St, Suite 100",
    city="Glastonbury, CT 06033", country="United States", hours="Monday – Saturday, 9 AM – 6 PM",
    shortHours="Mon – Sat: 9 AM – 6 PM", description="", social="", profile="")
faq = {}
for slug, page in pages.items():
    fields = records["Pages/"+slug] = dict(image="", imageAlt="", faq="")
    title = plain(first(page, "title"))
    description = next(n["props"]["content"] for n in elements(page)
                       if n["props"].get("name") == "description")
    records["SEO/"+slug] = dict(title=title, description=description, canonical="/"+slug+".html",
                                 ogTitle="", ogDescription="", ogImage="", indexing="yes")
    for n in elements(page):
        if n["tag"] == "details":
            question = plain(first(n, "summary"))
            answer = plain(first(n, "p"))
            key = faq.setdefault(question, "FAQ/"+str(len(faq)+1))
            row = records.setdefault(key, dict(question=question, answer=answer,
                category="Service terms", order=key.split("/")[1], pages=""))
            assert answer == row["answer"]
            row["pages"] = (row["pages"]+","+slug).strip(",")
            n["slot"] = key
        if n["props"].get("class") == "area":
            city, state = plain(first(n, "b")).split(", ")
            key = "Service Areas/"+city
            records.setdefault(key, dict(city=city, state=state, radius=re.search(r"(\d+)-mile",plain(n))[1],
                active="yes", description="", pages="index,service-areas", order=str(len(records))))
            n["slot"] = key
        if n["props"].get("class") == "promo":
            copy = plain(first(n, "p"))
            if slug == "index":
                promo["description"] = copy.split(" One eligible")[0]
                promo["restrictions"] = "One eligible"+copy.split(" One eligible")[1]
            else:
                promo["additional"] = re.search(r"Eligible additional.*?Inspection\.",copy)[0]
            n["slot"] = "Promotions/discount"
    if slug in services:
        code = services[slug]
        row = records["Services/"+code] = dict(name=names[codes.index(code)], page=slug,
            order=str(codes.index(code)+1), active="yes", image="", imageAlt="",
            description=plain(next(n for n in elements(page) if n["props"].get("class")=="lead")))
        group = next((n for n in elements(page) if n["props"].get("class")=="catalog"), None)
        row["related"] = ",".join(services[x["props"]["href"][:-5]] for x in elements(group)
                                  if x["tag"]=="a")
        if code == "fresh-home":
            row["components"] = "duct,dryer"


def prices(text, slug, code):
    # Resolve ambiguous numbers in the reviewed import using service context.
    def replace(match):
        amount = match[1]
        key = {"220":"duct","279":"fresh-home","319":"combined","40":"savings",
               "79":"bird-guard","149":"cap"}.get(amount)
        if amount == "119":
            key = "sanitize" if code=="sanitize" or "sanitizing (" in text else "chimney"
        if amount == "99":
            key = ("camera" if code=="camera" or "camera inspection (" in text
                   else "deodorize" if code=="deodorize" or "deodorizing (" in text else "dryer")
        assert key
        return "{{"+key+"}}"
    return re.sub(r"\$(\d+)",replace,text)


# Reuse the reviewed illustration without importing any home page offers.
first(pages["air-duct-sanitizing"], "main")["illustration"] = next(
    n for n in elements(pages["index"]) if n.get("props", {}).get("class") == "hero-visual"
)

for slug, page in pages.items():
    body = first(page, "body")
    pages[slug] = body
    own = services.get(slug)
    def walk(n, active=False, code=None, group="", parent=""):
        tag, props = n["tag"], n["props"]
        cls = props.get("class", "")
        if tag == "main":
            active = True
        if tag in ("svg","select","details") or n.get("slot"):
            return
        if cls in ("detail-body","detail-note","detail-hero","catalog","service","service featured"):
            group = cls
        if cls in ("service","service featured") and tag=="article" and any(x["tag"]=="h3" for x in elements(n)):
            code=lookup.get(plain(first(n,"h3")))
        if tag=="a" and group=="catalog":
            code=services.get(props["href"][:-5])
        if code:
            n["code"]=code
        if tag=="button" and props.get("data-service") in lookup:
            n["offer"]=lookup[props["data-service"]]
        for i, child in enumerate(n["children"]):
            if isinstance(child,dict):
                walk(child,active,code,group,tag)
                continue
            value = child.strip()
            if not value:
                continue
            if "$" in value:
                n["children"][i] = prices(child,slug,code or own)
                continue
            if any(v in value for v in ("(860)", "@gmail", "2389 Main", "Glastonbury, CT 06033","Sat:", "Saturday,")):
                continue
            if not active or tag not in ("h1","p","h2","h3","li","em","button","a","small"):
                continue
            if value in lookup and tag in ("h1","h3"):
                n["children"][i] = dict(item="Services/"+lookup[value],field="name")
                continue
            if group=="catalog" and tag=="p":
                if slug=="services" and code:
                    records["Services/"+code]["short description"]=value
                    n["children"][i]=dict(item="Services/"+code,field="short description")
                continue
            if group=="catalog":
                continue
            label = {"h1":"Hero heading","p":"Text","h2":"Section heading","h3":"Heading",
                     "li":"Included work","em":"Emphasis","a":"Link","button":"Call to action","small":"Note"}[tag]
            if cls=="lead":
                label="Introduction"
            if group=="detail-note" and tag=="p":
                label="Conditions and exclusions"
            item = "Pages/"+slug
            if own and (cls=="lead" or tag=="li" or group=="detail-note"):
                item="Services/"+own
            row=records[item]
            field=next((k for k,v in row.items() if v==value),None)
            if not field:
                field=label
                count=1
                while field in row:
                    count+=1
                    field=label+" "+str(count)
                row[field]=value
            n["children"][i]=dict(item=item,field=field,original=child)
    walk(body)
for code in services.values():
    row=records["Services/"+code]
    row.setdefault("short description",row["description"])
for key,row in records.items():
    if key.startswith("SEO/"):
        row["description"]=prices(row["description"],key.split("/")[1],None)
    if key.startswith("Services/"):
        row["description"]=prices(row["description"],row["page"],key.split("/")[1])
        row["short description"]=prices(row["short description"],row["page"],key.split("/")[1])
out=Path("generated/site")
out.mkdir(exist_ok=True,parents=True)
for name, value in {**pages,"initial":records,"routes":services}.items():
    (out/(name+".json")).write_text(json.dumps(value,ensure_ascii=False),encoding="utf8")
print("Compiled",len(pages),"layouts and",len(records),"structured items")
