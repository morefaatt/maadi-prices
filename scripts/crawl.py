"""Crawl Spinneys and Seoudi catalogues over their public GraphQL endpoints.

Writes one JSON line per product to data/<store>.jsonl. Public pages only:
no login, no cart, nothing that changes state on the store's side.
"""
import json, os, sys, time, urllib.parse, urllib.request, http.cookiejar
from concurrent.futures import ThreadPoolExecutor
import threading

UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')

CATS = 'query{categories(filters:{},pageSize:400){items{uid name url_path level children_count}}}'
PRODS = ('query($c:String!,$n:Int!,$p:Int!){products(filter:{category_uid:{eq:$c}},pageSize:$n,currentPage:$p)'
         '{total_count items{name sku url_key stock_status '
         'price_range{minimum_price{final_price{value currency} regular_price{value}}} special_price '
         'attributes{label value key} thumbnail{url} small_image{url} '
 '... on SimpleProduct{weight} ... on ConfigurableProduct{weight}}}}')

lock = threading.Lock()


def opener():
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    op.addheaders = [('User-Agent', UA), ('accept-language', 'en-EG,en;q=0.9'), ('accept', 'application/json')]
    return op


def fetch(op, url, data=None, ctype=None, tries=3):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data)
            if ctype:
                req.add_header('Content-Type', ctype)
            with op.open(req, timeout=40) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception:
            if attempt == tries - 1:
                raise
            time.sleep(2 + attempt * 3)


def call(store, op, query, variables=None):
    if store == 'spinneys':
        body = json.dumps({"query": query, "variables": variables or {}}).encode()
        return json.loads(fetch(op, "https://spinneys-egypt.com/graphql", data=body, ctype='application/json'))
    params = {"query": query, "store": "default"}
    if variables:
        params["variables"] = json.dumps(variables)
    return json.loads(fetch(op, "https://mcprod.seoudisupermarket.com/graphql?" + urllib.parse.urlencode(params)))


def crawl(store, workers=5, delay=0.5, page_size=200):
    op = opener()
    cats = call(store, op, CATS)['data']['categories']['items']
    leaves = [c for c in cats if str(c['children_count']) == '0' and c.get('url_path')]
    print(f"{store}: {len(cats)} categories, {len(leaves)} leaves", flush=True)

    os.makedirs('data', exist_ok=True)
    path = f'data/{store}.jsonl'
    out = open(path, 'w')
    errors = []

    def work(cat):
        op2 = opener()
        rows, page = [], 1
        while True:
            try:
                d = call(store, op2, PRODS, {"c": cat['uid'], "n": page_size, "p": page})
            except Exception as e:
                with lock:
                    errors.append(f"{cat['name']}: {e}")
                return rows
            pr = (d.get('data') or {}).get('products')
            if not pr:
                return rows
            for it in pr['items']:
                mp = (it.get('price_range') or {}).get('minimum_price') or {}
                rows.append({
                    'store': store, 'cat': cat['url_path'], 'name': it['name'], 'sku': it.get('sku'),
                    'url_key': it.get('url_key'), 'stock': it.get('stock_status'),
                    'price': (mp.get('final_price') or {}).get('value'),
                    'regular': (mp.get('regular_price') or {}).get('value'),
                    'special': it.get('special_price'), 'weight': it.get('weight'),
                    'image': ((it.get('thumbnail') or {}).get('url') or (it.get('small_image') or {}).get('url') or ''),
                    'attrs': {a['key']: a['value'] for a in (it.get('attributes') or [])},
                })
            if len(pr['items']) < page_size or page * page_size >= pr['total_count']:
                return rows
            page += 1
            time.sleep(delay)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for rows in pool.map(work, leaves):
            with lock:
                for r in rows:
                    out.write(json.dumps(r, ensure_ascii=False) + "\n")
                out.flush()
    out.close()

    seen, unique = set(), 0
    for line in open(path):
        r = json.loads(line)
        k = (r['store'], r['sku'])
        if k not in seen:
            seen.add(k)
            unique += 1
    print(f"{store}: {unique} unique products, {len(errors)} category errors", flush=True)
    for e in errors[:5]:
        print("  error:", e, flush=True)
    return unique


if __name__ == '__main__':
    which = sys.argv[1:] or ['spinneys', 'seoudi']
    counts = {}
    for store in which:
        counts[store] = crawl(store)
    json.dump(counts, open('data/crawl_counts.json', 'w'))
    if any(v < 5000 for v in counts.values()):
        print("crawl looks thin:", counts, flush=True)
        sys.exit(3)
