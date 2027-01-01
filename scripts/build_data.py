"""Turn the crawled catalogues into data/data.json.

Guards the published file: if a store comes back materially thinner than the last
published run, this exits non-zero and leaves the previous data.json untouched.

Stores are Cairo prices. No store asks for an address for the catalogues we read;
where one does, the reference district is recorded in the file as `ref` so a price
can be reproduced, and the app shows only "Cairo".
"""
import json, os, re, sys, datetime, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from categories import TAXONOMY, OTHER, classify, category_rows

STOP = set('''the of with and for in on pack pcs piece pieces ea each x new offer promo value family size giant mini
plus ml gr gm g kg l lt ltr litre liter litres liters cl oz pkt packet bag box bottle jar can tin tub sachet'''.split())
# Marketing words that say nothing about which product this is. They differ from store
# to store for the very same item, so keeping them in the key stopped different feeds
# from ever matching each other.
FILLER = set('''artificial colors colours flavors flavours flavour flavor preservatives preservative added
without no free-from enriched vitamin vitamins calcium iron source rich taste tasty delicious original
premium selected best quality imported product products item pieces piece approx approximately net drained
weight'''.split())
# Words that do change which product it is, so they must never be dropped.
VARIANT = set('''diet light lite zero sugar sugars sweetened unsweetened skimmed semi full fat low lactose
gluten salt salted unsalted roasted unroasted decaf decaffeinated whole sliced diced ground instant'''.split())
GENERIC_BRAND = set('''the fresh imported new large small mini family value pack organic local egyptian premium
selected best offer special frozen ready cooked plain natural pure original classic gold silver'''.split())
EXCL = ('electronics', 'appliances', 'mobile', 'tv', 'furniture', 'toys', 'home-', 'kitchen-ware',
        'sports', 'fashion', 'clothing', 'stationery', 'beauty', 'health-beauty', 'automotive',
        'jewelry', 'sacrifice', 'sheep', 'christmas', 'floaties')
STORES = ('spinneys', 'seoudi', 'hyperone', 'gourmet', 'metro')
DOMAIN = {
    'spinneys': 'https://spinneys-egypt.com/en/',
    'seoudi': 'https://seoudisupermarket.com/en/',
    'hyperone': 'https://www.hyperone.com.eg/en/product/',
    'gourmet': 'https://gourmetegypt.com/',
    'metro': 'https://egypt.metro-markets.com/product/',
}
THIN_FLOOR = 0.90   # a store may lose at most 10% of its products before we refuse to publish


def parse_size(name, attrs):
    t = name.lower()
    vw = (attrs or {}).get('volume_or_weight')
    m = re.search(r'(\d+(?:\.\d+)?)\s*([a-zA-Z]+)', vw) if vw else None
    if not m:
        m = re.search(r'(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|g|gm|gms|gr|grm|grams?|gram|ml|l|ltr|litre|liter|liters|litres|cl)\b', t)
    if m:
        v, u = float(m.group(1)), m.group(2).lower()
        if u in ('kg', 'kgs', 'kilo', 'kilos'): return round(v * 1000, 1), 'g'
        if u in ('g', 'gm', 'gms', 'gr', 'grm', 'gram', 'grams'): return round(v, 1), 'g'
        if u in ('l', 'ltr', 'litre', 'liter', 'liters', 'litres'): return round(v * 1000, 1), 'ml'
        if u == 'cl': return round(v * 10, 1), 'ml'
        if u == 'ml': return round(v, 1), 'ml'
    m2 = re.search(r'(\d+(?:\.\d+)?)\s*(pcs|pieces?|tea\s*bags?|bags?|tabs?|tablets?|caps|capsules?|rolls?|sheets?|wipes?|sachets?|cups?)\b', t)
    if m2:
        return float(m2.group(1)), 'ct'
    return None, None


def core(name):
    t = re.sub(r'[^a-z0-9\s]', ' ', name.lower())
    toks = []
    for w in t.split():
        if w in STOP or len(w) <= 1 or re.fullmatch(r'[\d.]+', w):
            continue
        # "220g", "1.5l": the pack size is already in its own field
        if re.fullmatch(r'\d+(?:[.,]\d+)?(kg|g|gm|gr|mg|ml|l|lt|ltr|cl|oz|lb)', w):
            continue
        if w in FILLER and w not in VARIANT:
            continue
        toks.append(w)
    return ' '.join(sorted(set(toks)))


def keep(r):
    return not any(x in (r.get('cat') or '').lower() for x in EXCL)


def brand_of(r):
    """The brand as the store states it. Gourmet and Metro publish no brand field, so
    for those the leading word of the name stands in, and only when it reads like a
    brand rather than a generic word. A derived brand never invents a match on its own:
    the size and the whole name have to line up as well."""
    b = (r.get('brand') or (r.get('attrs') or {}).get('product_brand_id') or '').strip()
    if b:
        # "El Bawadi", "elbawadi" and "Bawadi" are one brand; join the words and drop
        # the Arabic article so the same brand does not split into three keys.
        n = re.sub(r'[^a-z0-9\u0600-\u06FF]', '', b.lower())
        if n.startswith('el') and len(n) > 5:
            n = n[2:]
        elif n.startswith('al') and len(n) > 5:
            n = n[2:]
        return (n or b.lower()), False
    words = re.sub(r'[^A-Za-z0-9\s-]', ' ', r['name']).split()
    for w in words[:3]:
        if len(w) > 2 and w.lower() not in GENERIC_BRAND and not re.fullmatch(r'[\d.-]+', w):
            return w, True
        if w.lower() not in GENERIC_BRAND:
            continue
        break
    return '', True


def main():
    prods = []
    per_store = {}
    for store in STORES:
        path = f'data/{store}.jsonl'
        if not os.path.exists(path):
            print(f"missing {path}", file=sys.stderr)
            return 3
        seen = {}
        for line in open(path):
            r = json.loads(line)
            k = r.get('sku')
            if k not in seen:
                seen[k] = r
        per_store[store] = len(seen)
        for r in seen.values():
            if not keep(r) or not r.get('price'):
                continue
            ckey, _how = classify(r.get('cat'), r['name'])
            sv, su = parse_size(r['name'], r.get('attrs'))
            brand, derived = brand_of(r)
            key = f"{brand.lower()}|{core(r['name'])}|{sv}{su}" if (brand and sv) else None
            prods.append({
                'n': r['name'],
                'ar': ((r.get('attrs') or {}).get('localized_name') or '').strip(),
                's': store,
                'p': r['price'],
                'sz': (f"{sv:g}{su}" if sv else ''),
                'path': r['url_key'],
                'img': r.get('image') or '',
                'k': key,
                'c': ckey,
            })

    # Flyer offers: a price printed on a flyer with the dates it is good for, read
    # from the catalogues the ilofo channel indexes. They carry src='flyer' and
    # valid_to, are never given a match key (so a flyer price cannot become the
    # "cheapest" half of a cross-store pair by accident), and an expired flyer is
    # dropped the day after it stops being true rather than lingering as a price.
    today = datetime.date.today().isoformat()
    flyer_counts = collections.Counter()
    fdir = 'data/flyers'
    if os.path.isdir(fdir):
        for fn in sorted(os.listdir(fdir)):
            if not fn.endswith('.json'):
                continue
            try:
                rec = json.load(open(os.path.join(fdir, fn)))
            except Exception as e:
                print(f"unreadable flyer {fn}: {e}", file=sys.stderr)
                continue
            if not rec.get('rows') or (rec.get('valid_to') or '') < today:
                continue
            for r in rec['rows']:
                name = (r.get('name') or r.get('name_ar') or '').strip()
                try:
                    price = float(r.get('price') or 0)
                except Exception:
                    price = 0
                if not name or price <= 0:
                    continue
                ckey, _how = classify(rec.get('title', ''), name)
                prods.append({
                    'n': name,
                    'ar': (r.get('name_ar') or '').strip(),
                    's': rec['store'],
                    'p': price,
                    'sz': (r.get('pack') or '').strip(),
                    'path': rec.get('url', ''),
                    'img': '',
                    'k': None,
                    'c': r.get('cat') or ckey,
                    'src': 'flyer',
                    'valid_to': rec.get('valid_to', ''),
                })
                flyer_counts[rec['store']] += 1
    if flyer_counts:
        # Every flyer store needs a count of its own, or the app's store strip and
        # its "N stores" line leave it out while its rows are in the list.
        for store, n in flyer_counts.items():
            per_store[store] = per_store.get(store, 0) + n
        print(f"{sum(flyer_counts.values())} flyer rows in from {fdir}: "
              + ", ".join(f"{k} {v}" for k, v in flyer_counts.items()), file=sys.stderr)

    groups = collections.defaultdict(list)
    for x in prods:
        if x['k']:
            groups[x['k']].append(x)

    out_groups, conflicts = [], 0
    for key, arr in groups.items():
        by_store = collections.defaultdict(list)
        for x in arr:
            by_store[x['s']].append(x)
        if len(by_store) < 2:
            continue
        bad, items = False, []
        for store, lst in by_store.items():
            prices = [a['p'] for a in lst]
            if len(lst) > 1 and max(prices) / max(min(prices), 0.01) > 1.5:
                bad = True
            items.append(min(lst, key=lambda a: a['p']))
        if bad:
            conflicts += 1
            continue
        items.sort(key=lambda a: a['p'])
        ar = next((i['ar'] for i in items if i['ar']), '')
        out_groups.append([items[0]['n'], [[i['s'], i['p'], i['sz'], i['path']] for i in items], ar,
                           next((i['img'] for i in items if i.get('img')), ''), items[0]['c']])

    seen_singles = {}
    for x in prods:
        k = (x['s'], x['n'].strip().lower())
        if k not in seen_singles or x['p'] < seen_singles[k]['p']:
            seen_singles[k] = x
    # Interleave the single-store rows by store instead of writing one store's whole
    # catalogue after another. The app shows the head of this list, so store-major
    # order meant a category or a search only ever showed the first store in the file.
    per_store_rows = collections.defaultdict(list)
    for x in seen_singles.values():
        row = [x['n'], x['s'], x['p'], x['sz'], x['path'], x['ar'], x.get('img', ''), x['c']]
        # A flyer row carries its source and the date it stops being true; a
        # catalogue row carries neither, which is how the two stay distinguishable.
        if x.get('src') == 'flyer':
            row.append('flyer')
            row.append(x.get('valid_to', ''))
        per_store_rows[x['s']].append(row)
    order = [s for s in STORES if s in per_store_rows] + [s for s in per_store_rows if s not in STORES]
    singles, i = [], 0
    while True:
        added = False
        for store in order:
            rows = per_store_rows[store]
            if i < len(rows):
                singles.append(rows[i])
                added = True
        if not added:
            break
        i += 1

    # category ids follow the taxonomy order so a row's id never shifts between runs
    order = [k for k, _ar, _w in TAXONOMY] + [OTHER[0]]
    cid = {k: i for i, k in enumerate(order)}
    per_cat = collections.Counter()
    for g in out_groups:
        g[4] = cid.get(g[4], cid[OTHER[0]])
        per_cat[g[4]] += 1
    for row in singles:
        row[7] = cid.get(row[7], cid[OTHER[0]])
        per_cat[row[7]] += 1
    cat_counts = {order[i]: n for i, n in per_cat.items()}
    cats = [[k, ar, cat_counts.get(k, 0)] for k, ar, _w in TAXONOMY] + [[OTHER[0], OTHER[1], cat_counts.get(OTHER[0], 0)]]

    # Catalogue feeds only. The flyer offers were dropped at the user's request on
    # 31 Dec 2026; the key stays as an empty list so an older installed app that
    # still reads it does not break.
    offers = []

    # guard: never publish a materially thinner file than the last one
    prev_counts = {}
    if os.path.exists('data/data.json'):
        try:
            prev_counts = json.load(open('data/data.json')).get('counts', {})
        except Exception:
            prev_counts = {}
    thin = []
    # Only the crawled catalogue stores are a health signal here. Flyer volume rises
    # and falls with which catalogues are running, so a flyer store dropping is the
    # offers changing, not a failed crawl.
    for store, n in per_store.items():
        if store in flyer_counts:
            continue
        before = prev_counts.get(store)
        if before and n < before * THIN_FLOOR:
            thin.append(f"{store}: {n} now vs {before} last run")
    before_matched = prev_counts.get('matched')
    if before_matched and len(out_groups) < before_matched * THIN_FLOOR:
        thin.append(f"cross-store matches: {len(out_groups)} now vs {before_matched} last run")
    if thin:
        print("REFUSING TO PUBLISH, crawl came back thin:", file=sys.stderr)
        for line in thin:
            print("  " + line, file=sys.stderr)
        return 4

    read = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2))).strftime('%d %b %Y, %H:%M')
    data = {'read': read, 'area': 'Cairo', 'ref': 'Maadi',
            'domains': DOMAIN, 'cats': cats,
            'g': out_groups, 's': singles, 'o': offers,
            'counts': dict(per_store, matched=len(out_groups))}
    with open('data/data.json', 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
    # The app downloads this instead of the plain file: about 2 MB rather than 12 MB
    # over a phone connection, which is what made a refresh time out and leave an old
    # dataset on the device.
    import gzip
    with open('data/data.json', 'rb') as src, gzip.open('data/data.json.gz', 'wb', compresslevel=9) as dst:
        dst.write(src.read())

    print(", ".join(f"{s} {n}" for s, n in per_store.items()))
    print(f"{len(out_groups)} matched across stores, {conflicts} dropped for conflicting prices, "
          f"{len(singles)} single-store rows")
    print("categories:", ", ".join(f"{ar} {n}" for k, ar, n in cats if n))
    return 0


if __name__ == '__main__':
    sys.exit(main())
