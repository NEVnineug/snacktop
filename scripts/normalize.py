#!/usr/bin/env python3
"""Turn the raw catalogue dump (data/raw/*.json) into clean site data.

Usage:
    python3 scripts/normalize.py            # data only
    python3 scripts/normalize.py --images   # data + download / resize product photos

Outputs:
    src/data/products.json
    src/data/categories.json
    src/data/reviews.json        (store reviews)
    public/images/products/*.webp
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import concurrent.futures as cf
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "src" / "data"
IMG_DIR = ROOT / "public" / "images" / "products"
ORIGIN = "https://snacktop.com.ua"

# --------------------------------------------------------------------------- #
# Categories: order, cleaned names, short copy for cards / SEO                 #
# --------------------------------------------------------------------------- #
CATEGORIES = [
    ("sety", "Сети та бокси", "Готові набори для компанії та на подарунок", "box"),
    ("m-yaso", "М’ясо", "В’ялене м’ясо, слайси, соломка, вушка", "meat"),
    ("dzherky", "Джерки", "Тонкі в’ялені скибочки з маринадами", "jerky"),
    ("v-yalena-ryba-ta-preservy", "В’ялена риба та пресерви", "Класика до пива та морепродукти", "fish"),
    ("sneky", "Снеки", "Кальмар, тунець, краб і рибні снеки", "squid"),
    ("kovbasky", "Ковбаски", "Чорізо, кабаноси, салямі", "sausage"),
    ("syr", "Сир", "Копчена коса, сирні палички, чечіл", "cheese"),
    ("horikhy", "Горіхи", "Фісташка, арахіс, мигдаль, мікси", "nut"),
    ("ikra", "Ікра", "Червона ікра та в’ялена ікра", "caviar"),
    ("chypsy", "Чипси", "М’ясні та класичні чипси", "chips"),
    ("sukharyky-ta-hrinky", "Сухарики та грінки", "Хрусткі житні й пшеничні", "bread"),
    ("konservy", "Консерви", "Печінка тріски, шпроти, сардини", "can"),
    ("kukurudza", "Кукурудза", "Смажена хрустка кукурудза", "corn"),
    ("nasinnia", "Насіння", "Соняшник і гарбуз", "seed"),
]

SUBCATS = {
    "В'ялене М'ясо": ("vialene-miaso", "В’ялене м’ясо"),
    "М'ясні слайси сухі": ("miasni-slaisy-sukhi", "М’ясні слайси"),
    "М'ясні соломки": ("miasni-solomky", "М’ясна соломка"),
    "Свинячі вуха, п' яточки, язик": ("svyniachi-vukha-p-yatochky-yazyk", "Вушка, п’яточки, язик"),
}

# hand-picked category covers (most appetising photo)
COVERS = {
    "m-yaso": "svynyna-chipsy-v-yaleni-khamon-po-kozatski-500h",
    "dzherky": "palychky-zi-svynyny-peppa-500h",
    "ikra": "chervona-ikra-kety-190h",
    "sneky": "krevetka-sushena-papryka",
}

AVAIL = {"В наявності": "in_stock", "Очікується": "expected", "Немає в наявності": "out_of_stock"}


def clean_text(s: str) -> str:
    if not s:
        return s
    s = s.replace(" ", " ")
    # "В' ялена" / "в’ ялені" / "М' ясо" -> proper Ukrainian apostrophe
    s = re.sub(r"(\w)\s?['’ʼ`]\s+(?=[а-яіїєґa-z])", r"\1’", s)
    s = re.sub(r"(\w)['ʼ`](?=[а-яіїєґ])", r"\1’", s)
    # straight double quotes -> «»
    s = re.sub(r'"([^"]+)"', r"«\1»", s)
    s = re.sub(r"[ \t]+", " ", s)
    return s.strip()


def parse_price(s: str | None) -> int | None:
    if not s:
        return None
    digits = re.sub(r"[^\d]", "", s.split("грн")[0])
    return int(digits) if digits else None


def parse_weight(title: str, desc: str) -> dict:
    """Return {'grams': int|None, 'label': str|None, 'approx': bool}"""
    t = title.lower().replace(",", ".")
    m = re.search(r"\((\d+)\s*-\s*(\d+)\s*г\)", t)
    if m:
        return {"grams": None, "label": f"{m.group(1)}–{m.group(2)} г", "approx": True}
    m = re.search(r"(\d+(?:\.\d+)?)\s*кг", t)
    if m:
        kg = float(m.group(1))
        return {"grams": round(kg * 1000), "label": fmt_kg(kg), "approx": False}
    m = re.search(r"(\d+)\s*г(?![а-яіїє])", t)
    if m:
        g = int(m.group(1))
        approx = "+-" in t or "±" in t
        return {"grams": g, "label": f"{g} г", "approx": approx}
    m = re.search(r"Маса:\s*([\d.,]+)\s*(кг|г)", desc or "")
    if m:
        v = float(m.group(1).replace(",", "."))
        if m.group(2) == "кг":
            return {"grams": round(v * 1000), "label": fmt_kg(v), "approx": False}
        return {"grams": round(v), "label": f"{int(v)} г", "approx": False}
    return {"grams": None, "label": None, "approx": False}


def fmt_kg(kg: float) -> str:
    if kg < 1:
        return f"{round(kg * 1000)} г"
    s = f"{kg:.2f}".rstrip("0").rstrip(".").replace(".", ",")
    return f"{s} кг"


def sum_contents(items) -> int | None:
    total = 0
    for it in items:
        q = it["qty"].replace(",", ".")
        m = re.search(r"\((\d+(?:\.\d+)?)\s*(г|кг)\)", q) or re.search(r"(\d+(?:\.\d+)?)\s*(г|кг)\b", q)
        if not m:
            m = re.search(r"(\d+(?:\.\d+)?)\s*(г|кг)(?![а-яіїє])", it["name"] + " " + q)
        if not m:
            return None
        v = float(m.group(1))
        total += v * 1000 if m.group(2) == "кг" else v
    return round(total)


ITEM_RE = re.compile(r"(—|–|-)\s*\d|\d+\s*(г|кг|шт)\b|\bшт\b", re.I)


def structure_description(desc: str, title: str) -> dict:
    lines = [clean_text(l) for l in (desc or "").split("\n")]
    lines = [l for l in lines if l]
    blocks: list[dict] = []
    tip = None
    mass = None
    lead = None
    if lines:
        first = lines[0]
        norm = lambda x: re.sub(r"[^а-яіїєґa-z]", "", x.lower())
        if not re.match(r"^[-•–]\s", first) and len(first) < 80 and not first.endswith(".") and (
            norm(title)[:10] in norm(first) or norm(first)[:10] in norm(title) or len(first) < 45
        ):
            lead = first.rstrip(",")
            lines = lines[1:]
    in_list = None
    for l in lines:
        if re.match(r"^Ідея частування:", l):
            tip = l.split(":", 1)[1].strip()
            in_list = None
            continue
        if re.match(r"^Маса:", l):
            mass = l.split(":", 1)[1].strip().rstrip(".")
            in_list = None
            continue
        is_header = (l.endswith(":") and len(l) < 40) or re.match(r"^(Склад( боксу| набору)?|У наборі)\s*:?$", l)
        if is_header:
            in_list = {"type": "list", "title": l.rstrip(":"), "items": []}
            blocks.append(in_list)
            continue
        if re.match(r"^[-•–]\s+", l) and len(l) < 140:
            if in_list is None:
                in_list = {"type": "list", "title": "Склад", "items": []}
                blocks.append(in_list)
            l = re.sub(r"^[-•–]\s+", "", l)
        if in_list is not None and len(l) < 140 and ITEM_RE.search(l):
            parts = re.split(r"\s*[—–]\s*", l, maxsplit=1)
            if len(parts) == 2 and re.search(r"\d", parts[1]):
                in_list["items"].append({"name": parts[0].strip(), "qty": parts[1].strip()})
            else:
                m = re.match(r"^(.*?)(\d+\s*(?:г|кг|шт).*)$", l)
                if m and m.group(1).strip():
                    in_list["items"].append({"name": m.group(1).strip(" —-"), "qty": m.group(2).strip()})
                else:
                    in_list["items"].append({"name": l, "qty": ""})
            continue
        in_list = None
        blocks.append({"type": "p", "text": l})
    # drop empty lists (header without items) -> paragraph
    fixed = []
    for b in blocks:
        if b["type"] == "list" and not b["items"]:
            fixed.append({"type": "p", "text": b["title"] + ":"})
        else:
            fixed.append(b)
    # outro: last paragraph mentioning the shop
    if fixed and fixed[-1]["type"] == "p" and "Snack Top" in fixed[-1]["text"]:
        fixed[-1]["type"] = "outro"
    return {"lead": lead, "blocks": fixed, "tip": tip, "mass": mass}


def parse_privacy(txt: str) -> dict:
    lines = [clean_text(l) for l in txt.split("\n")]
    lines = [l for l in lines if l and l not in ("Головна Угода користувача",)]
    # drop page chrome
    stop = lines.index("Про нас") if "Про нас" in lines else len(lines)
    lines = lines[:stop]
    title = lines[0]
    intro = lines[1]
    i = lines.index("Зміст")
    j = next(k for k in range(i + 1, len(lines)) if re.match(r"^1\.\s", lines[k]))
    toc = lines[i + 1 : j]
    sections = []
    for l in lines[j:]:
        m = re.match(r"^(\d+)\.\s+(.+)$", l)
        if m and not re.match(r"^\d+\.\d", l):
            sections.append({"id": f"s{m.group(1)}", "n": int(m.group(1)), "title": m.group(2), "blocks": []})
            continue
        if not sections:
            continue
        sections[-1]["blocks"].append(l)
    return {"title": title, "intro": intro, "toc": toc, "sections": sections}


def big_url(src: str) -> str:
    # /content/images/46/395x480l85nn0/name.webp -> 1000x1215 fit
    return ORIGIN + re.sub(r"/\d+x\d+[a-z0-9]+/", "/1000x1215l85nn0/", src)


def main(download: bool) -> None:
    crawl = json.loads((RAW / "crawl.json").read_text())
    pages = json.loads((RAW / "products.json").read_text())
    reviews = json.loads((RAW / "reviews.json").read_text())
    home = json.loads((RAW / "home.json").read_text())

    membership: dict[str, list[str]] = {}
    listing: dict[str, dict] = {}
    order: dict[str, int] = {}
    for slug, cat in crawl["categories"].items():
        for i, it in enumerate(cat["items"]):
            membership.setdefault(it["url"], []).append(slug)
            listing.setdefault(it["url"], it)
            order.setdefault(it["url"], i)

    name_to_slug = {}
    for slug, *_ in CATEGORIES:
        h1 = crawl["categories"][slug]["h1"]
        name_to_slug[h1] = slug

    products = []
    images_todo = []
    for url, p in pages.items():
        li = listing[url]
        slug = url.strip("/").replace("/", "-")
        title = re.sub(r"(\d)\.(\d)", r"\1,\2", clean_text(p["title"]))
        crumbs = list(dict.fromkeys(p["crumbs"]))[1:-1]
        primary = name_to_slug.get(crumbs[0]) if crumbs else None
        if not primary:
            primary = membership[url][0]
        sub = None
        if len(crumbs) > 1 and crumbs[1] in SUBCATS:
            sub = SUBCATS[crumbs[1]][0]
        cats = list(dict.fromkeys([primary] + membership[url]))

        srcs = p["imgs"] or ([li["img"]] if li.get("img") else [])
        imgs = []
        for i, src in enumerate(srcs[:6]):
            base = f"{slug}-{i + 1}"
            imgs.append(base)
            images_todo.append((big_url(src), base))

        desc = structure_description(p["desc"], title)
        weight = parse_weight(title, p["desc"])
        contents = [it for b in desc["blocks"] if b["type"] == "list" for it in b["items"]]
        if weight["grams"] is None and not weight["approx"] and contents:
            total = sum_contents(contents)
            if total:
                weight = {"grams": total, "label": fmt_kg(total / 1000), "approx": False, "fromContents": True}
        price = parse_price(p["price"]) or parse_price(li["price"])
        old = parse_price(li.get("oldPrice"))
        revs = [
            {
                "name": clean_text(r["name"] or "Покупець"),
                "date": r["date"],
                "rating": r["rating"],
                "text": clean_text(r["text"] or ""),
            }
            for r in reviews.get(url, [])
        ]
        m = re.match(r"(\d+)", p.get("comments") or "")
        review_count = max(int(m.group(1)) if m else 0, len(revs))
        rated = [r["rating"] for r in revs if r["rating"]]
        rating = round(sum(rated) / len(rated), 1) if rated else None

        badges = []
        stickers = [s.lower() for s in p["stickers"]]
        if "хіт" in stickers:
            badges.append("hit")
        if "новинка" in stickers:
            badges.append("new")
        if url in home["gift"]:
            badges.append("gift")

        products.append(
            {
                "id": int(li["id"]),
                "slug": slug,
                "legacyUrl": url,
                "title": title,
                "sku": (li["sku"] or "").strip(),
                "price": price,
                "oldPrice": old,
                "availability": AVAIL.get((p["avail"] or li["avail"] or "").strip(), "in_stock"),
                "category": primary,
                "subcategory": sub,
                "categories": cats,
                "badges": badges,
                "weight": weight,
                "pricePerKg": round(price * 1000 / weight["grams"]) if price and weight["grams"] and not weight["approx"] else None,
                "images": imgs,
                "positions": len(contents),
                "description": desc,
                "rating": rating,
                "reviewCount": review_count,
                "reviews": revs,
                "order": order[url],
            }
        )

    # popularity: hits first (home order), then new, then category order
    hit_rank = {u: i for i, u in enumerate(home["hits"])}
    new_rank = {u: i for i, u in enumerate(home["new"])}
    for p in products:
        u = p["legacyUrl"]
        p["popularity"] = (
            hit_rank.get(u, 99) * 1 + (0 if u in hit_rank else 100) + (new_rank.get(u, 50) if u not in hit_rank else 0)
            + p["reviewCount"] * -3 + p["order"] * 0.01
        )
    products.sort(key=lambda p: p["popularity"])
    for i, p in enumerate(products):
        p["popularity"] = i
        del p["order"]

    # categories
    cats_out = []
    for slug, name, tagline, icon in CATEGORIES:
        items = [p for p in products if slug in p["categories"]]
        in_stock = [p for p in items if p["availability"] == "in_stock"]
        withimg = [p for p in in_stock if p["images"]] or [p for p in items if p["images"]]
        cover = next((p for p in withimg if p["badges"]), withimg[0])
        if slug in COVERS:
            cover = next(p for p in products if p["slug"] == COVERS[slug])
        subs = []
        if slug == "m-yaso":
            for _, (sslug, sname) in SUBCATS.items():
                n = sum(1 for p in items if p["subcategory"] == sslug)
                subs.append({"slug": sslug, "name": sname, "count": n})
        prices = [p["price"] for p in items if p["price"]]
        cats_out.append(
            {
                "slug": slug,
                "name": name,
                "tagline": tagline,
                "icon": icon,
                "count": len(items),
                "minPrice": min(prices),
                "cover": cover["images"][0],
                "subcategories": subs,
            }
        )

    store_reviews = [
        {"name": clean_text(r["name"]), "date": r["date"], "rating": r["rating"], "text": clean_text(r["text"])}
        for r in reviews["/store-reviews/"]
    ]

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "privacy.json").write_text(json.dumps(parse_privacy(crawl["pages"]["privacypolicy"]["txt"]), ensure_ascii=False, indent=1))
    (OUT / "products.json").write_text(json.dumps(products, ensure_ascii=False, indent=1))
    (OUT / "categories.json").write_text(json.dumps(cats_out, ensure_ascii=False, indent=1))
    (OUT / "reviews.json").write_text(json.dumps(store_reviews, ensure_ascii=False, indent=1))
    (OUT / "home.json").write_text(
        json.dumps(
            {
                "hits": [u.strip("/") for u in home["hits"]],
                "new": [u.strip("/") for u in home["new"]],
            },
            ensure_ascii=False,
            indent=1,
        )
    )
    print(f"products: {len(products)}, categories: {len(cats_out)}, images: {len(images_todo)}")

    if download:
        fetch_images(images_todo)


def fetch_images(todo):
    from PIL import Image

    IMG_DIR.mkdir(parents=True, exist_ok=True)
    tmp = ROOT / ".cache" / "img"
    tmp.mkdir(parents=True, exist_ok=True)
    sizes = {}

    def one(job):
        url, base = job
        out_l = IMG_DIR / f"{base}-960.webp"
        out_s = IMG_DIR / f"{base}-480.webp"
        if not (out_l.exists() and out_s.exists()):
            raw = tmp / f"{base}.webp"
            if not raw.exists():
                subprocess.run(
                    ["curl", "-sfL", "--retry", "3", "-A", "Mozilla/5.0", "-o", str(raw), url],
                    check=True,
                )
            im = Image.open(raw).convert("RGB")
            for w, path in ((960, out_l), (480, out_s)):
                r = im.copy()
                if r.width > w:
                    r = r.resize((w, round(r.height * w / r.width)), Image.LANCZOS)
                r.save(path, "WEBP", quality=78, method=6)
        im = Image.open(out_l)
        return base, [im.width, im.height]

    with cf.ThreadPoolExecutor(8) as ex:
        for base, wh in ex.map(one, todo):
            sizes[base] = wh
    (OUT / "image-sizes.json").write_text(json.dumps(sizes, indent=0))
    print("images ok:", len(sizes))


if __name__ == "__main__":
    main("--images" in sys.argv)
