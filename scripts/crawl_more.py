"""Crawl the additional Cairo supermarket catalogues.

Public pages only: no login, no cart, nothing that changes state on the store's side.

Stores:
  hyperone  Magento GraphQL (GET) at www.hyperone.com.eg/graphql
  gourmet   Magento GraphQL (GET) at gourmetegypt.com/graphql
  metro     server-rendered HTML catalogue at egypt.metro-markets.com

Work is saved per category (per page for metro) under data/parts/<store>/, so an
interrupted run picks up where it stopped. When every part is present the parts
are merged into data/<store>.jsonl, same shape as crawl.py.

Usage: python scripts/crawl_more.py [store ...] [--budget SECONDS]
"""
import json, os, re, sys, time, urllib.parse, urllib.request, ssl
import queue
import threading

UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE
PARTS = 'data/parts'
lock = threading.Lock()

CATS = ('query{categories(filters:{},pageSize:500,currentPage:%d)'
        '{items{uid name url_path level children_count}}}')

BASE_FIELDS = ('name sku url_key stock_status '
               'price_range{minimum_price{final_price{value} regular_price{value}}} '
               'special_price thumbnail{url} small_image{url}')

PRODS_ATTRS = ('query($c:String!,$n:Int!,$p:Int!){products(filter:{category_uid:{eq:$c}},'
               'pageSize:$n,currentPage:$p){total_count items{' + BASE_FIELDS +
               ' attributes{label value key} ... on SimpleProduct{weight}}}}')
PRODS_PLAIN = ('query($c:String!,$n:Int!,$p:Int!){products(filter:{category_uid:{eq:$c}},'
               'pageSize:$n,currentPage:$p){total_count items{' + BASE_FIELDS +
               ' ... on SimpleProduct{weight}}}}')

STORES = {
    'hyperone': {'kind': 'magento', 'gql': 'https://www.hyperone.com.eg/graphql', 'attrs': True},
    'gourmet': {'kind': 'magento', 'gql': 'https://gourmetegypt.com/graphql', 'attrs': False},
    'metro': {'kind': 'html'},
}


def run_pool(items, work, workers=8, budget=0):
    """Run work(item) across a small pool; stop handing out new items once the
    time budget is spent. Items already started are finished and saved."""
    q = queue.Queue()
    for it in items:
        q.put(it)
    t0 = time.time()

    def runner():
        while True:
            if budget and time.time() - t0 > budget:
                return
            try:
                it = q.get_nowait()
            except queue.Empty:
                return
            try:
                work(it)
            except Exception as e:
                print('  error:', it, repr(e)[:120], flush=True)

    threads = [threading.Thread(target=runner) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()


def get(url, tries=3, timeout=25):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url)
            req.add_header('User-Agent', UA)
            req.add_header('accept', 'application/json, text/html;q=0.9')
            req.add_header('accept-language', 'en-EG,en;q=0.9')
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception:
            if attempt == tries - 1:
                raise
            time.sleep(2 + attempt * 3)


def gql(url, query, variables=None):
    params = {'query': query}
    if variables:
        params['variables'] = json.dumps(variables)
    return json.loads(get(url + '?' + urllib.parse.urlencode(params)))


def part_path(store, key):
    d = os.path.join(PARTS, store)
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, str(key) + '.jsonl')


def have(store, key):
    p = part_path(store, key)
    return os.path.exists(p) and os.path.getsize(p) >= 0


def write_part(store, key, rows):
    p = part_path(store, key)
    tmp = p + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as fh:
        for r in rows:
            fh.write(json.dumps(r, ensure_ascii=False) + '\n')
    os.replace(tmp, p)


def merge(store, keys):
    out_path = f'data/{store}.jsonl'
    seen, n = set(), 0
    with open(out_path, 'w', encoding='utf-8') as out:
        for k in keys:
            p = part_path(store, k)
            if not os.path.exists(p):
                continue
            for line in open(p, encoding='utf-8'):
                r = json.loads(line)
                if r['sku'] in seen:
                    continue
                seen.add(r['sku'])
                out.write(line)
                n += 1
    print(f"{store}: merged {n} unique products -> {out_path}", flush=True)
    return n


def magento_keys(store):
    cfg = STORES[store]
    cats, page = [], 1
    while True:
        d = gql(cfg['gql'], CATS % page)
        items = d['data']['categories']['items']
        cats += items
        if len(items) < 500:
            break
        page += 1
        time.sleep(0.3)
    leaves = [c for c in cats if str(c['children_count']) == '0' and c.get('url_path')]
    print(f"{store}: {len(cats)} categories, {len(leaves)} leaves", flush=True)
    return [(c['uid'], c) for c in leaves]


def crawl_magento(store, budget=0, workers=8, page_size=200):
    cfg = STORES[store]
    query = PRODS_ATTRS if cfg['attrs'] else PRODS_PLAIN
    leaves = magento_keys(store)
    todo = [c for uid, c in leaves if not have(store, uid)]
    print(f"{store}: {len(leaves) - len(todo)} done, {len(todo)} to fetch", flush=True)
    errors = []

    def work(cat):
        rows, p = [], 1
        while True:
            try:
                d = gql(cfg['gql'], query, {'c': cat['uid'], 'n': page_size, 'p': p})
            except Exception as e:
                with lock:
                    errors.append(f"{cat['name']}: {e}")
                return
            pr = (d.get('data') or {}).get('products')
            if not pr or not pr.get('items'):
                break
            for it in pr['items']:
                mp = (it.get('price_range') or {}).get('minimum_price') or {}
                attrs = {a['key']: a['value'] for a in (it.get('attributes') or [])}
                rows.append({
                    'store': store, 'cat': cat['url_path'], 'name': it['name'], 'sku': it.get('sku'),
                    'url_key': it.get('url_key'), 'stock': it.get('stock_status'),
                    'price': (mp.get('final_price') or {}).get('value'),
                    'regular': (mp.get('regular_price') or {}).get('value'),
                    'special': it.get('special_price'), 'weight': it.get('weight'),
                    'image': ((it.get('thumbnail') or {}).get('url') or (it.get('small_image') or {}).get('url') or ''),
                    'brand': (attrs.get('product_brand_id') or attrs.get('brand') or '').strip(),
                    'attrs': attrs,
                })
            if len(pr['items']) < page_size or p * page_size >= pr['total_count']:
                break
            p += 1
            time.sleep(0.25)
        write_part(store, cat['uid'], rows)

    run_pool(todo, work, workers=workers, budget=budget)
    remaining = [c for uid, c in leaves if not have(store, uid)]
    if remaining and budget == 0:
        # one more pass for whatever failed on a transient error
        print(f"{store}: retrying {len(remaining)} categories", flush=True)
        run_pool(remaining, work, workers=max(2, workers // 2), budget=0)
        remaining = [c for uid, c in leaves if not have(store, uid)]
    for e in errors[:5]:
        print('  error:', e, flush=True)
    if remaining:
        # merge what we have: build_data's thin guard is what decides whether a
        # partial crawl is good enough to publish, and a store that is missing
        # entirely would block every other store's fresh prices.
        print(f"{store}: {len(remaining)} categories could not be read, merging the rest", flush=True)
    return merge(store, [uid for uid, _ in leaves])


CARD = re.compile(
    r'data-id="(?P<id>\d+)"(?:(?!data-id=").)*?'
    r'href="https://egypt\.metro-markets\.com/product/(?P<slug>[^"]+)"(?:(?!data-id=").)*?'
    r'data-src="(?P<img>[^"]+)"(?:(?!data-id=").)*?'
    r'<h5>\s*(?P<name>[^<]+?)\s*</h5>(?:(?!data-id=").)*?'
    r'<p class="after">\s*(?P<price>[\d.,]+)\s*LE', re.S)


def crawl_metro(budget=0, workers=10):
    first = get('https://egypt.metro-markets.com/search?page=1')
    pages = [int(x) for x in re.findall(r'search\?page=(\d+)', first)] or [1]
    total = max(pages)
    print(f"metro: {total} catalogue pages", flush=True)
    keys = list(range(1, total + 1))
    todo = [k for k in keys if not have('metro', k)]
    print(f"metro: {len(keys) - len(todo)} done, {len(todo)} to fetch", flush=True)
    def work(n):
        try:
            html = get(f'https://egypt.metro-markets.com/search?page={n}') if n > 1 else first
        except Exception as e:
            print('  error page', n, e, flush=True)
            return
        rows = []
        for m in CARD.finditer(html):
            price = float(m.group('price').replace(',', ''))
            rows.append({'store': 'metro', 'cat': 'search', 'name': m.group('name'),
                         'sku': m.group('id'), 'url_key': m.group('slug'), 'stock': 'IN_STOCK',
                         'price': price, 'regular': price, 'special': None, 'weight': None,
                         'image': m.group('img'), 'brand': '', 'attrs': {}})
        write_part('metro', n, rows)

    run_pool(todo, work, workers=workers, budget=budget)
    remaining = [k for k in keys if not have('metro', k)]
    if remaining and budget == 0:
        print(f"metro: retrying {len(remaining)} pages", flush=True)
        run_pool(remaining, work, workers=max(2, workers // 2), budget=0)
        remaining = [k for k in keys if not have('metro', k)]
    if remaining:
        print(f"metro: {len(remaining)} pages could not be read, merging the rest", flush=True)
    return merge('metro', keys)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:]]
    budget = 0
    if '--budget' in args:
        i = args.index('--budget')
        budget = int(args[i + 1])
        del args[i:i + 2]
    which = args or ['hyperone', 'gourmet', 'metro']
    counts = {}
    for store in which:
        counts[store] = crawl_metro(budget=budget) if store == 'metro' else crawl_magento(store, budget=budget)
    print(json.dumps(counts), flush=True)
