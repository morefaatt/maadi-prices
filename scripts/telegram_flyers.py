#!/usr/bin/env python3
"""Read a public Telegram channel's web preview (t.me/s/<channel>) and turn each
flyer post into a catalogue record in the same shape the ilofo flyers used:

  {catalog_id, store, type, title, valid_from, valid_to, url, pages, read_at, rows}

Nothing here reads product prices: a post gives the flyer images, the store and the
validity window. The rows come from reading the images. What this script guarantees
is that every row it later carries is stamped with its source, its store and the
date the offer stops being true, so a flyer price can never pass as a shelf price.
"""
import json
import re
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser

MONTHS = {
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'مايو': 5, 'يونيو': 6,
    'يوليو': 7, 'اغسطس': 8, 'أغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10,
    'نوفمبر': 11, 'ديسمبر': 12,
    'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
    'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12,
}

STORES = [
    ('bim', ['bim', 'بيم']),
    ('carrefour', ['carrefour', 'كارفور']),
    ('spinneys', ['spinneys', 'سبينس']),
    ('seoudi', ['seoudi', 'سعودي']),
    ('hyperone', ['hyperone', 'هايبر وان', 'هايبروان']),
    ('gourmet', ['gourmet', 'جورميه']),
    ('metro', ['metro', 'مترو']),
    ('lulu', ['lulu', 'لولو']),
    ('oscar', ['oscar', 'أوسكار', 'اوسكار']),
    ('mahmoud', ['mahmoud', 'محمود']),
]


def posts(html):
    """One record per message, read out of the channel's web preview HTML."""
    out = []
    for block in re.split(r'tgme_widget_message_wrap', html)[1:]:
        cap = re.search(r'tgme_widget_message_text[^>]*>(.*?)</div>', block, re.S)
        caption = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', cap.group(1))).strip() if cap else ''
        link = re.search(r'href="(https?://eg\.ilofo\.com/[^"]+/catalogs/\d+)"', block)
        dt = re.search(r'<time[^>]*datetime="([^"]+)"', block)
        imgs = re.findall(r"url\('(https://cdn\.ilofo\.com/[^']+)'\)", block)
        imgs += re.findall(r'<img src="(https://cdn\d?\.telesco\.pe/[^"]+)"', block)
        pid = re.search(r'data-post="([^"]+)"', block)
        out.append({
            'id': pid.group(1).split('/')[-1] if pid else '',
            'datetime': dt.group(1) if dt else '',
            'caption': caption,
            'link': link.group(1) if link else '',
            'images': imgs,
        })
    return out


def store_of(text, link=''):
    """The store comes from the catalogue link the post carries; the caption is the
    fallback. eg.ilofo.com/<store-slug>/catalogs/<id>"""
    m = re.search(r'eg\.ilofo\.com/([a-z0-9-]+)/catalogs/(\d+)', link or '')
    if m:
        return m.group(1), m.group(2)
    low = (text or '').lower()
    for key, words in STORES:
        for w in words:
            if w in low:
                return key, ''
    return '', ''


def dates_of(text, posted):
    """Read the validity window out of the caption; fall back to a week from the post."""
    t = (text or '').lower().replace('–', '-').replace('—', '-')
    found = []
    for name, num in MONTHS.items():
        for m in re.finditer(r'(?<!\d)(\d{1,2})(?!\d)\s*' + re.escape(name), t):
            found.append((int(m.group(1)), num))
        # the year's first two digits must not read as a day
        for m in re.finditer(re.escape(name) + r'\s*(\d{1,2})(?!\d)', t):
            found.append((int(m.group(1)), num))
    # "من ١ حتى ٣ يناير" names the month once, after the second day
    for m in re.finditer(r'من\s*(\d{1,2})\s*(?:حتى|إلى|-)\s*(\d{1,2})\s*([^\W\d_]+)', t):
        num = MONTHS.get(m.group(3))
        if num:
            found.append((int(m.group(1)), num))
            found.append((int(m.group(2)), num))
    for m in re.finditer(r'(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?', t):
        found.append((int(m.group(1)), int(m.group(2))))
    posted_day = datetime.fromisoformat(posted.replace('Z', '+00:00')) if posted else datetime.now(timezone.utc)
    out = []
    for day, month in found[:2]:
        year = posted_day.year
        # a window that runs into January from a December post
        if month < posted_day.month - 6:
            year += 1
        try:
            out.append(datetime(year, month, day).date().isoformat())
        except ValueError:
            continue
    # A window can run from December into January, and the month names are matched
    # in whatever order they appear, so order the candidates before taking the ends.
    if out:
        out.sort()
        return out[0], out[-1]
    return posted_day.date().isoformat(), (posted_day + timedelta(days=6)).date().isoformat()


def fetch(channel, limit=40):
    url = f'https://t.me/s/{channel}'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; prices-reader)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        html = r.read().decode('utf-8', 'replace')
    catalogs = []
    for item in posts(html)[-limit:]:
        store, cid = store_of(item['caption'], item.get('link', ''))
        if not store:
            continue
        vf, vt = dates_of(item['caption'], item['datetime'])
        catalogs.append({
            'catalog_id': f"ilofo-{cid}" if cid else f"tg-{channel}-{item['id']}",
            'store': store,
            'catalog_url': item.get('link', ''),
            'type': 'flyer',
            'title': (item['caption'].strip().split('\n')[0] or f'{store} flyer')[:160],
            'valid_from': vf,
            'valid_to': vt,
            'url': f"https://t.me/{channel}/{item['id']}",
            'pages': len(item['images']),
            'images': item['images'],
            'read_at': datetime.now(timezone.utc).astimezone().isoformat(timespec='seconds'),
            'rows': [],
        })
    return catalogs


if __name__ == '__main__':
    ch = sys.argv[1].rstrip('/').split('/')[-1] if len(sys.argv) > 1 else ''
    if not ch:
        sys.exit('usage: telegram_flyers.py <channel-or-url>')
    got = fetch(ch)
    print(json.dumps(got, ensure_ascii=False, indent=1))
