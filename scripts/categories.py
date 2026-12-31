"""One shared category set for all five catalogues.

Each store files its products its own way, and several of them file the same
product under a promotion ("offers", "flash-sale", "christmas", "top-offers")
instead of a product type. So the store's path is cleaned of promotion words
first, mapped through the table below, and only when that says nothing does the
product name decide. A product that still matches nothing is reported as
uncategorised rather than pushed into a category it does not belong to.

Usage:
    from categories import TAXONOMY, classify, category_rows
"""
import re

# (key, Arabic label, keywords). Order matters: the first match wins, so the
# more specific or the more shopper-useful shelf comes first.
TAXONOMY = [
    ('frozen',     'مجمدات ومثلجات',      ['frozen', 'ice cream', 'icecream', 'مثلجات', 'مجمد', 'ايس كريم']),
    ('baby',       'مستلزمات أطفال',      ['baby', 'infant', 'diaper', 'pampers', 'nappies', 'اطفال', 'حفاضات', 'بامبرز']),
    ('pet',        'حيوانات أليفة',        ['pet food', 'pet ', 'cat food', 'dog food', 'litter', 'قطط', 'كلاب']),
    ('paper',      'ورق ومناديل',         ['paper product', 'tissue', 'tissues', 'napkin', 'kitchen towel', 'toilet paper', 'مناديل', 'ورق']),
    ('cleaning',   'تنظيف ومنظفات',       ['cleaning', 'cleaner', 'detergent', 'bleach', 'laundry', 'disinfect', 'antibacterial', 'anti-bacterial', 'dishwash', 'fabric softener', 'scrub', 'sponge', 'brush', 'منظف', 'كلور', 'غسيل', 'معطر', 'جلي']),
    ('personal',   'عناية شخصية',         ['beauty', 'personal care', 'shampoo', 'conditioner', 'soap', 'toothpaste', 'toothbrush', 'skincare', 'skin care', 'haircare', 'hair care', 'deodorant', 'shav', 'razor', 'sanitary', 'cosmetic', 'شامبو', 'صابون', 'معجون', 'عناية', 'مزيل عرق', 'حلاقة']),
    ('health',     'صحة ومكملات',         ['pharmac', 'medicine', 'vitamin', 'supplement', 'first aid', 'face mask', 'medical', 'فيتامين', 'مكملات', 'ادوية']),
    ('household',  'أدوات منزلية ومطبخ',   ['home', 'kitchen', 'tableware', 'cookware', 'utensil', 'storage', 'container', 'garden', 'car', 'appliance', 'foil', 'cling', 'bottle', 'tumbler', 'mug', 'flask', 'thermos', 'pot', 'lid', 'bauble', 'wreath', 'decor', 'ادوات', 'مطبخ', 'اواني', 'منزل', 'زجاجة', 'كوب']),
    ('produce',    'خضار وفاكهة',          ['fruit', 'vegetable', 'produce', 'greens', 'grapefruit', 'orange', 'apple', 'banana', 'tomato', 'potato', 'onion', 'cucumber', 'lemon', 'mango', 'strawberr', 'watermelon', 'melon', 'peach', 'grape', 'فاكهة', 'خضار', 'خضروات', 'طماطم', 'بطاطس', 'بصل', 'ليمون']),
    ('meat',       'لحوم ودواجن وأسماك',    ['meat', 'poultry', 'chicken', 'beef', 'veal', 'lamb', 'fish', 'seafood', 'butchery', 'deli', 'cold cut', 'mortadella', 'sausage', 'لحوم', 'دواجن', 'فراخ', 'سمك', 'لانشون', 'بسطرمة']),
    ('cheese',     'جبن وألبان',           ['cheese', 'dairy', 'milk', 'yogurt', 'yoghurt', 'laban', 'cream', 'butter', 'egg', 'جبن', 'البان', 'لبن', 'زبادي', 'بيض', 'زبدة', 'قشطة']),
    ('bakery',     'خبز ومخبوزات',        ['bakery', 'bread', 'toast', 'croissant', 'pastry', 'خبز', 'توست', 'مخبوزات', 'كرواسون']),
    ('grains',     'أرز ومكرونة وسكر',     ['rice', 'pasta', 'macaroni', 'noodle', 'spaghetti', 'couscous', 'bulgur', 'grain', 'flour', 'sugar', 'semolina', 'ارز', 'مكرونة', 'شعرية', 'دقيق', 'حبوب', 'سكر', 'سميد']),
    ('oils',       'زيوت وسمن',            ['oil', 'ghee', 'margarine', 'زيت', 'سمن', 'سمنة']),
    ('cans',       'معلبات وصلصات',        ['canned', 'can ', 'tin ', 'sauce', 'paste', 'ketchup', 'mayonnaise', 'mayo', 'vinegar', 'tuna', 'pickle', 'olive', 'jam', 'honey', 'spread', 'salsa', 'معلب', 'صلصة', 'كاتشب', 'مايونيز', 'خل', 'تونة', 'مخلل', 'زيتون', 'مربى', 'عسل']),
    ('spices',     'توابل وأعشاب',         ['spice', 'herb', 'salt', 'pepper', 'cumin', 'seasoning', 'stock cube', 'توابل', 'بهارات', 'ملح', 'فلفل', 'كمون', 'اعشاب']),
    ('coffee_tea', 'قهوة وشاي',            ['coffee', 'tea', 'espresso', 'nescafe', 'cappuccino', 'قهوة', 'شاي', 'نسكافيه']),
    ('drinks',     'مشروبات وعصائر',       ['beverage', 'juice', 'soda', 'soft drink', 'cola', 'water', 'drink', 'energy drink', 'malt', 'عصير', 'مياه', 'مشروب', 'كولا', 'مشروبات']),
    ('sweets',     'حلويات وشوكولاتة',      ['chocolate', 'candy', 'sweet', 'confection', 'halva', 'tahini', 'dessert', 'شوكولاتة', 'حلويات', 'حلوى', 'طحينة']),
    ('biscuits',   'بسكويت وكيك',          ['biscuit', 'cookie', 'cake', 'wafer', 'cracker', 'rusk', 'بسكويت', 'كيك', 'ويفر']),
    ('snacks',     'مقرمشات ومكسرات',      ['chip', 'snack', 'popcorn', 'nut', 'seed', 'puff', 'شيبسي', 'مكسرات', 'مقرمشات', 'لب']),
    ('breakfast',  'فطار وحبوب إفطار',     ['cereal', 'corn flake', 'flakes', 'oat', 'muesli', 'granola', 'كورن فليكس', 'شوفان', 'حبوب افطار']),
]

OTHER = ('other', 'غير مصنف')

# Words that describe a promotion, a season or a shop layout rather than a product.
PROMO = set('''offers offer flash sale flash-sale top-offers new-arrivals deals deal promo promotions campaign
christmas seasonal season ramadan eid bundles bundle back-to-school school-essentials express-delivery
diets keto gourmet-19th-anniversary 19-summer-bundles summer icon exclusive star-products best-price
most-wanted best-sellers featured new hot value-pack saving savings discount clearance'''.split())

KEY_INDEX = {k: (i, ar) for i, (k, ar, _) in enumerate(TAXONOMY)}


def _norm(text):
    return re.sub(r'[^a-z0-9\u0600-\u06FF]+', ' ', (text or '').lower()).strip()


def _match(text):
    """Keyword match on whole words. A plain substring test matched "cola" inside
    "chocolate", which is how chocolate ended up in drinks."""
    t = ' ' + _norm(text) + ' '
    for key, _ar, words in TAXONOMY:
        for w in words:
            w = w.strip()
            if not w:
                continue
            # an optional plural, so "fruits" still matches "fruit" while "chocolate"
            # no longer matches "cola"
            pattern = (r'(?<![a-z0-9\u0600-\u06FF])' + re.escape(w) + r'(?:s|es)?'
                       r'(?![a-z0-9\u0600-\u06FF])')
            if re.search(pattern, t):
                return key
    return None


def clean_path(path):
    """Drop promotion segments, keeping the product-type ones, deepest first."""
    parts = [p for p in (path or '').split('/') if p and p.lower() not in PROMO]
    return parts


def classify(path, name):
    """The deepest shelf the store filed the product under decides first, because
    that is its most specific statement; then the name; then it is uncategorised."""
    for segment in reversed(clean_path(path)):
        key = _match(segment)
        if key:
            return key, 'path'
    key = _match(name)
    if key:
        return key, 'name'
    return OTHER[0], 'none'


def category_rows(counts):
    """The published category list: [key, arabic label, product count], biggest first."""
    rows = [[k, ar, counts.get(k, 0)] for k, ar, _ in TAXONOMY]
    rows.append([OTHER[0], OTHER[1], counts.get(OTHER[0], 0)])
    rows.sort(key=lambda r: -r[2])
    return rows
