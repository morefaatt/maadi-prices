(function () {
  var D = null;
  var LABEL = { spinneys: 'سبينس', seoudi: 'سعودي', hyperone: 'هايبر وان', gourmet: 'جورميه', metro: 'مترو',
    bim: 'بيم', carrefour: 'كارفور', kazyon: 'كازيون', supeco: 'سوبيكو', 'al-rayah-market': 'الراية',
    'royal-house': 'رويال هاوس', 'hyper-aswaq-el-sharqiya': 'هايبر أسواق الشرقية', 'awlad-ragab': 'أولاد رجب',
    'abo-el-soud-hyper': 'أبو السعود', 'hyper-al-nisr': 'هايبر النسر' };
  var ORDER = ['spinneys', 'seoudi', 'hyperone', 'gourmet', 'metro', 'bim', 'carrefour', 'supeco', 'kazyon',
    'al-rayah-market', 'awlad-ragab', 'royal-house', 'hyper-aswaq-el-sharqiya', 'hyper-al-nisr', 'abo-el-soud-hyper'];
  var DOMAIN = { spinneys: 'https://spinneys-egypt.com/en/', seoudi: 'https://seoudisupermarket.com/en/',
    hyperone: 'https://www.hyperone.com.eg/en/product/', gourmet: 'https://gourmetegypt.com/',
    metro: 'https://egypt.metro-markets.com/product/' };
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹';

  // A flyer row's link is the catalogue URL itself; a catalogue row's is a path on
  // the store's own site.
  function linkFor(store, path) {
    if (/^https?:/i.test(path || '')) return path;
    return (DOMAIN[store] || '') + (path || '');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(v) { return v.toFixed(2) + ' EGP'; }
  function friendly(raw) {
    var m = /^(\d{1,2}) (\w{3}) (\d{4}), (\d{2}):(\d{2})$/.exec(raw || '');
    if (!m) return raw || '';
    var i = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(m[2]);
    if (i < 0) return raw;
    var h = +m[4], suf = h >= 12 ? 'م' : 'ص', hh = h % 12 === 0 ? 12 : h % 12;
    return (+m[1]) + ' ' + MONTHS[i] + ' ' + m[3] + '، ' + hh + ':' + m[5] + ' ' + suf;
  }
  function shortDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? (+m[3]) + ' ' + MONTHS[(+m[2]) - 1] + ' ' + m[1] : (iso || '');
  }
  function norm(s) {
    s = String(s).toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627');
    s = s.replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A');
    s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(AR.indexOf(d)); });
    s = s.replace(/[\u06F0-\u06F9]/g, function (d) { return String(FA.indexOf(d)); });
    return s.replace(/\s+/g, ' ').trim();
  }

  var LEX = {"لبن": ["milk", "البان", "حليب"], "حليب": ["milk", "البان", "لبن"], "البان": ["milk", "حليب", "لبن"], "milk": ["البان", "حليب", "لبن"], "جبن": ["cheese", "جبنة", "جبنه"], "جبنة": ["cheese", "جبن", "جبنه"], "جبنه": ["cheese", "جبن", "جبنة"], "cheese": ["جبن", "جبنة", "جبنه"], "زبدة": ["butter", "زبده"], "زبده": ["butter", "زبدة"], "butter": ["زبدة", "زبده"], "زبادي": ["yoghurt", "yogurt", "روب", "يوغرت"], "يوغرت": ["yoghurt", "yogurt", "روب", "زبادي"], "روب": ["yoghurt", "yogurt", "زبادي", "يوغرت"], "yoghurt": ["yogurt", "روب", "زبادي", "يوغرت"], "yogurt": ["yoghurt", "روب", "زبادي", "يوغرت"], "كريمة": ["cream", "قشده", "قشطة"], "قشطة": ["cream", "قشده", "كريمة"], "قشده": ["cream", "قشطة", "كريمة"], "cream": ["قشده", "قشطة", "كريمة"], "بيض": ["egg", "بيضة"], "بيضة": ["egg", "بيض"], "egg": ["بيض", "بيضة"], "eggs": ["egg", "بيض", "بيضة"], "ارز": ["rice", "أرز", "رز"], "أرز": ["rice", "ارز", "رز"], "رز": ["rice", "أرز", "ارز"], "rice": ["أرز", "ارز", "رز"], "مكرونة": ["macaroni", "pasta", "penne", "spaghetti", "معكرونة", "مكرونه"], "معكرونة": ["macaroni", "pasta", "penne", "spaghetti", "مكرونة", "مكرونه"], "مكرونه": ["macaroni", "pasta", "penne", "spaghetti", "معكرونة", "مكرونة"], "pasta": ["macaroni", "penne", "spaghetti", "معكرونة", "مكرونة", "مكرونه"], "macaroni": ["pasta", "penne", "spaghetti", "معكرونة", "مكرونة", "مكرونه"], "spaghetti": ["macaroni", "pasta", "penne", "معكرونة", "مكرونة", "مكرونه"], "penne": ["macaroni", "pasta", "spaghetti", "معكرونة", "مكرونة", "مكرونه"], "دقيق": ["flour", "طحين"], "طحين": ["flour", "دقيق"], "flour": ["دقيق", "طحين"], "سكر": ["sugar"], "sugar": ["سكر"], "زيت": ["oil"], "oil": ["زيت"], "سمنة": ["ghee", "سمنه"], "سمنه": ["ghee", "سمنة"], "ghee": ["سمنة", "سمنه"], "شاي": ["tea"], "tea": ["شاي"], "قهوة": ["coffee", "بن", "قهوه"], "قهوه": ["coffee", "بن", "قهوة"], "بن": ["coffee", "قهوة", "قهوه"], "coffee": ["بن", "قهوة", "قهوه"], "نسكافيه": ["nescafe", "nescafé"], "nescafe": ["nescafé", "نسكافيه"], "nescafé": ["nescafe", "نسكافيه"], "عصير": ["juice"], "juice": ["عصير"], "مياه": ["water", "ماء", "مياة"], "مياة": ["water", "ماء", "مياه"], "ماء": ["water", "مياة", "مياه"], "water": ["ماء", "مياة", "مياه"], "بيبسي": ["cola", "pepsi", "soda", "soft drink", "غازية", "غازيه", "كولا"], "كولا": ["cola", "pepsi", "soda", "soft drink", "بيبسي", "غازية", "غازيه"], "غازية": ["cola", "pepsi", "soda", "soft drink", "بيبسي", "غازيه", "كولا"], "غازيه": ["cola", "pepsi", "soda", "soft drink", "بيبسي", "غازية", "كولا"], "cola": ["pepsi", "soda", "soft drink", "بيبسي", "غازية", "غازيه", "كولا"], "pepsi": ["cola", "soda", "soft drink", "بيبسي", "غازية", "غازيه", "كولا"], "soda": ["cola", "pepsi", "soft drink", "بيبسي", "غازية", "غازيه", "كولا"], "soft drink": ["cola", "pepsi", "soda", "بيبسي", "غازية", "غازيه", "كولا"], "ملح": ["salt"], "salt": ["ملح"], "فلفل": ["pepper"], "pepper": ["فلفل"], "كمون": ["cumin"], "cumin": ["كمون"], "قرفة": ["cinnamon", "قرفه"], "قرفه": ["cinnamon", "قرفة"], "cinnamon": ["قرفة", "قرفه"], "فراخ": ["chicken", "دجاج", "دجاجة"], "دجاج": ["chicken", "دجاجة", "فراخ"], "دجاجة": ["chicken", "دجاج", "فراخ"], "chicken": ["دجاج", "دجاجة", "فراخ"], "لحمة": ["beef", "meat", "بقر", "لحم", "لحوم"], "لحم": ["beef", "meat", "بقر", "لحمة", "لحوم"], "لحوم": ["beef", "meat", "بقر", "لحم", "لحمة"], "بقر": ["beef", "meat", "لحم", "لحمة", "لحوم"], "beef": ["meat", "بقر", "لحم", "لحمة", "لحوم"], "meat": ["beef", "بقر", "لحم", "لحمة", "لحوم"], "سمك": ["fish", "tuna"], "fish": ["tuna", "سمك"], "tuna": ["fish", "تونة", "سمك"], "تونة": ["tuna"], "سجق": ["salami", "sausage", "سوسيس"], "سوسيس": ["salami", "sausage", "سجق"], "sausage": ["salami", "سجق", "سوسيس"], "salami": ["sausage", "سجق", "سوسيس"], "لانشون": ["luncheon", "lunchon"], "luncheon": ["lunchon", "لانشون"], "lunchon": ["luncheon", "لانشون"], "عيش": ["bread", "toast", "توست", "خبز"], "خبز": ["bread", "toast", "توست", "عيش"], "توست": ["bread", "toast", "خبز", "عيش"], "bread": ["toast", "توست", "خبز", "عيش"], "toast": ["bread", "توست", "خبز", "عيش"], "بسكويت": ["biscuit", "cookie", "بسكوت"], "بسكوت": ["biscuit", "cookie", "بسكويت"], "biscuit": ["cookie", "بسكوت", "بسكويت"], "cookie": ["biscuit", "بسكوت", "بسكويت"], "شوكولاتة": ["chocolate", "شوكولاته", "شيكولاتة"], "شوكولاته": ["chocolate", "شوكولاتة", "شيكولاتة"], "شيكولاتة": ["chocolate", "شوكولاتة", "شوكولاته"], "chocolate": ["شوكولاتة", "شوكولاته", "شيكولاتة"], "شيبسي": ["chips", "crisps", "شيبس"], "شيبس": ["chips", "crisps", "شيبسي"], "chips": ["crisps", "شيبس", "شيبسي"], "crisps": ["chips", "شيبس", "شيبسي"], "حلاوة": ["candy", "sweets", "بونبون", "كندر"], "بونبون": ["candy", "sweets", "حلاوة", "كندر"], "كندر": ["candy", "sweets", "بونبون", "حلاوة"], "candy": ["sweets", "بونبون", "حلاوة", "كندر"], "sweets": ["candy", "بونبون", "حلاوة", "كندر"], "مربى": ["jam", "marmalade", "مربه"], "مربه": ["jam", "marmalade", "مربى"], "jam": ["marmalade", "مربه", "مربى"], "marmalade": ["jam", "مربه", "مربى"], "عسل": ["honey"], "honey": ["عسل"], "حلاوة طحينية": ["halva", "tahini", "طحينية"], "طحينية": ["halva", "tahini", "حلاوة طحينية"], "halva": ["tahini", "حلاوة طحينية", "طحينية"], "tahini": ["halva", "حلاوة طحينية", "طحينية"], "زيتون": ["olive"], "olive": ["زيتون"], "olives": ["olive", "زيتون"], "طرشي": ["pickle", "مخلل"], "مخلل": ["pickle", "طرشي"], "pickle": ["طرشي", "مخلل"], "pickles": ["pickle", "طرشي", "مخلل"], "طماطم": ["tomato", "بندورة"], "بندورة": ["tomato", "طماطم"], "tomato": ["بندورة", "طماطم"], "بطاطس": ["potato", "بطاطا"], "بطاطا": ["potato", "بطاطس"], "potato": ["بطاطا", "بطاطس"], "بصل": ["onion"], "onion": ["بصل"], "توم": ["garlic", "ثوم"], "ثوم": ["garlic", "توم"], "garlic": ["توم", "ثوم"], "ليمون": ["lemon"], "lemon": ["ليمون"], "برتقال": ["orange"], "orange": ["برتقال"], "تفاح": ["apple"], "apple": ["تفاح"], "موز": ["banana"], "banana": ["موز"], "مانجو": ["mango", "مانجا"], "مانجا": ["mango", "مانجو"], "mango": ["مانجا", "مانجو"], "عنب": ["grape"], "grape": ["عنب"], "فراولة": ["strawberry", "فراوله"], "فراوله": ["strawberry", "فراولة"], "strawberry": ["فراولة", "فراوله"], "بلح": ["date", "dates", "تمر"], "تمر": ["date", "dates", "بلح"], "dates": ["date", "بلح", "تمر"], "date": ["dates", "بلح", "تمر"], "خيار": ["cucumber"], "cucumber": ["خيار"], "جزر": ["carrot"], "carrot": ["جزر"], "بسلة": ["peas", "بسله"], "بسله": ["peas", "بسلة"], "peas": ["بسلة", "بسله"], "فول": ["beans", "fava", "فاصوليا"], "فاصوليا": ["beans", "fava", "فول"], "beans": ["fava", "فاصوليا", "فول"], "fava": ["beans", "فاصوليا", "فول"], "عدس": ["lentil"], "lentil": ["عدس"], "lentils": ["lentil", "عدس"], "حمص": ["chickpea", "hummus"], "chickpea": ["hummus", "حمص"], "hummus": ["chickpea", "حمص"], "chickpeas": ["chickpea", "hummus", "حمص"], "بطاطس مقلية": ["french fries", "fries"], "fries": ["french fries", "بطاطس مقلية"], "french fries": ["fries", "بطاطس مقلية"], "مجمد": ["frozen", "مجمدات"], "مجمدات": ["frozen", "مجمد"], "frozen": ["مجمد", "مجمدات"], "ايس كريم": ["ice cream", "آيس كريم", "جيلاتي"], "آيس كريم": ["ice cream", "ايس كريم", "جيلاتي"], "جيلاتي": ["ice cream", "آيس كريم", "ايس كريم"], "ice cream": ["آيس كريم", "ايس كريم", "جيلاتي"], "icecream": ["ice cream", "آيس كريم", "ايس كريم", "جيلاتي"], "كيك": ["cake", "تورتة"], "تورتة": ["cake", "كيك"], "cake": ["تورتة", "كيك"], "خليط": ["mix"], "mix": ["خليط"], "flour mix": ["mix", "خليط"], "منظف": ["bleach", "cleaner", "detergent", "dettol", "ديتول", "كلور", "منظفات"], "منظفات": ["bleach", "cleaner", "detergent", "dettol", "ديتول", "كلور", "منظف"], "كلور": ["bleach", "cleaner", "detergent", "dettol", "ديتول", "منظف", "منظفات"], "ديتول": ["bleach", "cleaner", "detergent", "dettol", "كلور", "منظف", "منظفات"], "detergent": ["bleach", "cleaner", "dettol", "ديتول", "كلور", "منظف", "منظفات"], "cleaner": ["bleach", "detergent", "dettol", "ديتول", "كلور", "منظف", "منظفات"], "bleach": ["cleaner", "detergent", "dettol", "ديتول", "كلور", "منظف", "منظفات"], "dettol": ["bleach", "cleaner", "detergent", "ديتول", "كلور", "منظف", "منظفات"], "صابون": ["soap", "صابونة"], "صابونة": ["soap", "صابون"], "soap": ["صابون", "صابونة"], "شامبو": ["shampoo"], "shampoo": ["شامبو"], "معجون اسنان": ["toothpaste", "معجون"], "معجون": ["toothpaste", "معجون اسنان"], "toothpaste": ["معجون", "معجون اسنان"], "مناديل": ["napkin", "tissue", "كلينكس"], "كلينكس": ["napkin", "tissue", "مناديل"], "tissue": ["napkin", "كلينكس", "مناديل"], "napkin": ["tissue", "كلينكس", "مناديل"], "بامبرز": ["diaper", "pampers", "حفاضات"], "حفاضات": ["diaper", "pampers", "بامبرز"], "diaper": ["pampers", "بامبرز", "حفاضات"], "pampers": ["diaper", "بامبرز", "حفاضات"], "diapers": ["diaper", "pampers", "بامبرز", "حفاضات"], "مسحوق غسيل": ["ariel", "detergent powder", "persil", "اريال", "برسيل"], "اريال": ["ariel", "detergent powder", "persil", "برسيل", "مسحوق غسيل"], "برسيل": ["ariel", "detergent powder", "persil", "اريال", "مسحوق غسيل"], "detergent powder": ["ariel", "persil", "اريال", "برسيل", "مسحوق غسيل"], "ariel": ["detergent powder", "persil", "اريال", "برسيل", "مسحوق غسيل"], "persil": ["ariel", "detergent powder", "اريال", "برسيل", "مسحوق غسيل"], "washing powder": ["ariel", "detergent powder", "persil", "اريال", "برسيل", "مسحوق غسيل"], "سائل اطباق": ["dish", "fairy", "فيري"], "فيري": ["dish", "fairy", "سائل اطباق"], "dish": ["fairy", "سائل اطباق", "فيري"], "fairy": ["dish", "سائل اطباق", "فيري"], "dish soap": ["dish", "fairy", "سائل اطباق", "فيري"], "فويل": ["aluminium", "foil", "ورق الومنيوم"], "ورق الومنيوم": ["aluminium", "foil", "فويل"], "foil": ["aluminium", "فويل", "ورق الومنيوم"], "aluminium": ["foil", "فويل", "ورق الومنيوم"], "اكياس": ["bags"], "bags": ["اكياس"], "معلب": ["can", "canned", "كونسروة", "معلبة"], "معلبة": ["can", "canned", "كونسروة", "معلب"], "كونسروة": ["can", "canned", "معلب", "معلبة"], "canned": ["can", "كونسروة", "معلب", "معلبة"], "can": ["canned", "كونسروة", "معلب", "معلبة"], "صلصة": ["ketchup", "paste", "sauce", "صوص", "كاتشب"], "صوص": ["ketchup", "paste", "sauce", "صلصة", "كاتشب"], "كاتشب": ["ketchup", "paste", "sauce", "صلصة", "صوص"], "sauce": ["ketchup", "paste", "صلصة", "صوص", "كاتشب"], "ketchup": ["paste", "sauce", "صلصة", "صوص", "كاتشب"], "paste": ["ketchup", "sauce", "صلصة", "صوص", "كاتشب"], "مايونيز": ["mayo", "mayonnaise"], "mayonnaise": ["mayo", "مايونيز"], "mayo": ["mayonnaise", "مايونيز"], "خل": ["vinegar"], "vinegar": ["خل"], "بشاميل": ["bechamel"], "bechamel": ["بشاميل"], "spaghetti sauce": ["bechamel", "بشاميل"], "مرقة": ["broth", "soup", "stock", "شوربة"], "شوربة": ["broth", "soup", "stock", "مرقة"], "stock": ["broth", "soup", "شوربة", "مرقة"], "soup": ["broth", "stock", "شوربة", "مرقة"], "broth": ["soup", "stock", "شوربة", "مرقة"], "اندومي": ["indomie", "noodles", "شعرية", "نودلز"], "نودلز": ["indomie", "noodles", "اندومي", "شعرية"], "شعرية": ["indomie", "noodles", "اندومي", "نودلز"], "noodles": ["indomie", "اندومي", "شعرية", "نودلز"], "indomie": ["noodles", "اندومي", "شعرية", "نودلز"], "شوفان": ["oat", "oats"], "oats": ["oat", "شوفان"], "oat": ["oats", "شوفان"], "كورن فليكس": ["cornflakes", "flakes"], "cornflakes": ["flakes", "كورن فليكس"], "flakes": ["cornflakes", "كورن فليكس"], "مكسرات": ["almond", "cashew", "nuts", "pistachio", "فستق", "كاجو", "لوز"], "لوز": ["almond", "cashew", "nuts", "pistachio", "فستق", "كاجو", "مكسرات"], "كاجو": ["almond", "cashew", "nuts", "pistachio", "فستق", "لوز", "مكسرات"], "فستق": ["almond", "cashew", "nuts", "pistachio", "كاجو", "لوز", "مكسرات"], "nuts": ["almond", "cashew", "pistachio", "فستق", "كاجو", "لوز", "مكسرات"], "almond": ["cashew", "nuts", "pistachio", "فستق", "كاجو", "لوز", "مكسرات"], "cashew": ["almond", "nuts", "pistachio", "فستق", "كاجو", "لوز", "مكسرات"], "pistachio": ["almond", "cashew", "nuts", "فستق", "كاجو", "لوز", "مكسرات"], "زبيب": ["raisin"], "raisin": ["زبيب"], "raisins": ["raisin", "زبيب"], "بذور": ["seeds", "sesame", "سمسم"], "سمسم": ["seeds", "sesame", "بذور"], "seeds": ["sesame", "بذور", "سمسم"], "sesame": ["seeds", "بذور", "سمسم"], "اغذية اطفال": ["baby food", "cerelac", "سيريلاك"], "سيريلاك": ["baby food", "cerelac", "اغذية اطفال"], "baby food": ["cerelac", "اغذية اطفال", "سيريلاك"], "cerelac": ["baby food", "اغذية اطفال", "سيريلاك"], "دايت": ["diet", "zero"], "diet": ["zero", "دايت"], "zero": ["diet", "دايت"], "cola diet": ["diet", "zero", "دايت"], "قارورة": ["bottle"], "bottle": ["قارورة"], "water bottle": ["bottle", "قارورة"], "فحم": ["charcoal"], "charcoal": ["فحم"], "بوتاجاز": ["gas", "انبوبة"], "انبوبة": ["gas", "بوتاجاز"], "gas": ["انبوبة", "بوتاجاز"], "علبة مناديل": ["box"], "box": ["علبة مناديل"], "tissues box": ["box", "علبة مناديل"]};

  var idx = { g: [], o: [], s: [] };
  var CATS = [];
  var STORES = [];
  var cat = -1;
  var store = '';
  var limit = 30;

  function $(id) { return document.getElementById(id); }

  function load(raw) {
    try { D = JSON.parse(raw); } catch (e) { D = null; }
    if (!D) { $('status').textContent = 'تعذّر تحميل البيانات.'; return; }
    idx.g = D.g.map(function (g) { return norm(g[0] + ' ' + (g[2] || '')); });
    idx.o = (D.o || []).map(function (o) { return norm(o[0] + ' ' + (o[8] || '')); });
    idx.s = D.s.map(function (s) { return norm(s[0] + ' ' + (s[5] || '') + ' ' + (LABEL[s[1]] || '')); });
    if (D.domains) { for (var k in D.domains) { if (D.domains[k]) DOMAIN[k] = D.domains[k]; } }
    // Every store the data actually has, in a fixed order, never a silent subset.
    var have = D.counts || {};
    // Defensive: a store with rows but no count entry still gets a chip, so no store
    // can be in the list yet missing from the strip.
    (D.s || []).forEach(function (r) { if (r[1] && !have[r[1]]) have[r[1]] = 1; });
    STORES = ORDER.filter(function (k) { return have[k]; });
    Object.keys(have).forEach(function (k) {
      if (have[k] && LABEL[k] && STORES.indexOf(k) < 0) STORES.push(k);
    });
    $('fact').textContent = 'أسعار القاهرة · ' + STORES.length + ' متاجر · قراءة ' + friendly(D.read);
    var names = STORES.map(function (k) { return LABEL[k] || k; }).join('، ');
    $('foot').innerHTML = 'الأسعار أسعار القاهرة، مقروءة آليًا من كتالوجات المتاجر العلنية في ' + esc(friendly(D.read)) + '. '
      + esc(names) + '. وهي غير مرتبطة بعنوان توصيل، فقد يختلف السعر عند الباب. '
      + 'وتظهر تحت «نفس المنتج في أكثر من متجر» المطابقات الدقيقة فقط في الماركة والاسم وحجم العبوة.';
    CATS = D.cats || [];
    $('status').innerHTML = '';
    paint();
  }

  function catName(i) { return (CATS[i] && CATS[i][1]) || 'غير مصنف'; }

  /* ---------- the store strip: all stores, always, draggable by a real handle ---------- */

  function renderStrip(counts, total) {
    var h = '<button class="chip' + (store === '' ? ' on' : '') + '" data-store="">الكل <span class="n">' + total + '</span></button>';
    STORES.forEach(function (k) {
      var n = counts[k] || 0;
      h += '<button class="chip' + (store === k ? ' on' : '') + (n ? '' : ' dim') + '" data-store="' + k + '">' +
           esc(LABEL[k] || k) + ' <span class="n">' + n + '</span></button>';
    });
    $('strip').innerHTML = h;
    syncThumb();
  }

  var strip = $('strip'), track = $('track'), thumb = $('thumb');
  var rtl = true;

  function slMin() { return strip.scrollLeft < 0 ? -(strip.scrollWidth - strip.clientWidth) : 0; }
  function slSpan() { return Math.max(1, strip.scrollWidth - strip.clientWidth); }

  function syncThumb() {
    if (!strip || !track || !thumb) return;
    var sw = strip.scrollWidth, cw = strip.clientWidth;
    if (sw <= cw + 2) { track.style.display = 'none'; return; }
    track.style.display = '';
    try { rtl = getComputedStyle(strip).direction === 'rtl'; } catch (e) {}
    var tw = Math.max(34, Math.round(track.clientWidth * cw / sw));
    var span = slSpan(), min = slMin();
    var r = Math.min(1, Math.max(0, (strip.scrollLeft - min) / span));
    var room = Math.max(0, track.clientWidth - tw);
    var left = rtl ? (1 - r) * room : r * room;
    thumb.style.width = tw + 'px';
    thumb.style.right = 'auto';
    thumb.style.left = Math.round(left) + 'px';
  }

  if (strip) {
    strip.addEventListener('scroll', syncThumb, { passive: true });
    window.addEventListener('resize', syncThumb);

    var drag = null;
    function pointX(e) { return e.touches ? e.touches[0].clientX : e.clientX; }
    function startDrag(e) {
      if (track.style.display === 'none') return;
      var room = track.clientWidth - thumb.offsetWidth;
      if (room <= 0) return;
      drag = { x: pointX(e), from: strip.scrollLeft, span: slSpan(), min: slMin(), room: room };
      thumb.style.background = '#0b6b4f';
      e.preventDefault();
    }
    function moveDrag(e) {
      if (!drag) return;
      // Drag the handle itself: the content follows the finger, both directions.
      var dx = pointX(e) - drag.x;
      var dr = (rtl ? -dx : dx) / drag.room;
      var r = Math.min(1, Math.max(0, (drag.from - drag.min) / drag.span + dr));
      strip.scrollLeft = drag.min + r * drag.span;
      e.preventDefault();
    }
    function endDrag() { if (drag) { drag = null; try { thumb.style.background = ''; } catch (e) {} } }
    thumb.addEventListener('mousedown', startDrag);
    thumb.addEventListener('touchstart', startDrag, { passive: false });
    document.addEventListener('mousemove', moveDrag);
    document.addEventListener('touchmove', moveDrag, { passive: false });
    document.addEventListener('mouseup', endDrag);
    document.addEventListener('touchend', endDrag);
    track.addEventListener('click', function (e) {
      if (e.target === thumb || thumb.contains(e.target)) return;
      var rect = track.getBoundingClientRect();
      var rel = (rect.right - pointX(e)) / track.clientWidth;
      strip.scrollLeft = slMin() + Math.min(1, Math.max(0, rel)) * slSpan();
    });
  }

  /* ---------- back handling: the page tells the phone when it has something to close ---------- */

  function syncBack() {
    var open = cat >= 0 || store !== '' || ($('q').value || '').trim().length > 0;
    try { if (window.MPAndroid && window.MPAndroid.setPageBack) window.MPAndroid.setPageBack(open); } catch (e) {}
  }

  window.MP_back = function () {
    if (cat >= 0) { cat = -1; limit = 30; render($('q').value); window.scrollTo(0, 0); return; }
    if (store !== '') { store = ''; render($('q').value); return; }
    var q = $('q');
    if ((q.value || '').trim()) { q.value = ''; render(''); }
  };

  /* ---------- rendering ---------- */

  function renderCats() {
    var h = '<div class="count">اختر قسمًا لترى كل ما فيه، أو اكتب اسم منتج في البحث.</div><div class="cats">';
    CATS.forEach(function (c, i) {
      if (!c[2]) return;
      h += '<button class="cat" data-cat="' + i + '"><span class="cat-n">' + esc(c[1]) + '</span>' +
           '<span class="cat-c">' + c[2] + '</span></button>';
    });
    h += '</div>';
    $('out').innerHTML = h;
    renderStrip({}, 0);
    syncBack();
  }

  function nameBlock(ar, en, img) {
    var t = img ? '<img class="thumbimg" src="' + esc(img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '';
    return '<div class="head">' + t + '<div class="names">' +
      '<div class="name">' + esc(ar || en) + '</div>' +
      (ar ? '<div class="en">' + esc(en) + '</div>' : '') + '</div></div>';
  }

  // A query word matches if it, its Arabic/English twin, or its singular form is in
  // the row. Only Seoudi names products in Arabic; without this, an Arabic search
  // shows one store and looks like the others are missing.
  function expand(w) {
    var set = [w];
    var cand = [w];
    if (LEX[w]) cand = cand.concat(LEX[w]);
    if (w.length > 3 && w.indexOf('ال') === 0) cand.push(w.slice(2));
    if (w.length > 3 && w.charAt(w.length - 1) === 'ه') cand.push(w.slice(0, -1) + 'ة');
    if (w.length > 3 && w.slice(-1) === 'ا') cand.push(w.slice(0, -1) + 'ى');
    cand.forEach(function (v) {
      if (set.indexOf(v) < 0) set.push(v);
      if (LEX[v]) LEX[v].forEach(function (x) { if (set.indexOf(x) < 0) set.push(x); });
    });
    return set;
  }

  function render(q) {
    var out = $('out'), status = $('status');
    var terms = norm(q).split(' ').filter(Boolean).map(expand);
    if (!D) return;
    if (!terms.length && cat < 0) { status.innerHTML = ''; renderCats(); return; }
    status.innerHTML = '';
    function hit(t) {
      return terms.every(function (vs) {
        for (var i = 0; i < vs.length; i++) if (t.indexOf(vs[i]) !== -1) return true;
        return false;
      });
    }
    var inCat = function (id) { return cat < 0 || id === cat; };
    var g = D.g.filter(function (r, i) { return inCat(r[4]) && hit(idx.g[i]); });
    var o = (D.o || []).filter(function (_, i) { return hit(idx.o[i]); });
    var s = D.s.filter(function (r, i) { return inCat(r[7]) && hit(idx.s[i]); });

    // Counts per store for what is actually showing, so every store is visible even
    // when the current list has nothing from it.
    var counts = {};
    g.forEach(function (r) { r[1].forEach(function (it) { counts[it[0]] = (counts[it[0]] || 0) + 1; }); });
    s.forEach(function (r) { counts[r[1]] = (counts[r[1]] || 0) + 1; });
    var totalRows = s.length + g.reduce(function (n, r) { return n + r[1].length; }, 0);

    var gv = store ? g.filter(function (r) { return r[1].some(function (it) { return it[0] === store; }); }) : g;
    var sv = store ? s.filter(function (r) { return r[1] === store; }) : s;

    var h = '';
    if (cat >= 0) {
      h += '<div class="catbar"><button class="back" id="backcats">كل الأقسام</button>' +
           '<span class="cat-title">' + esc(catName(cat)) + '</span></div>';
    }
    h += '<div class="count">' + gv.length + ' متطابق في أكثر من متجر، ' + sv.length + ' متوفر في متجر واحد' +
         (store ? ' · ' + esc(LABEL[store] || store) : '') + '</div>';
    if (!gv.length && !o.length && !sv.length) {
      out.innerHTML = h + '<div class="empty">لا يوجد منتج يطابق «' + esc(q.trim()) + '»' +
        (store ? ' في ' + esc(LABEL[store] || store) : '') + '. جرّب كلمة أقصر أو كما يكتبها المتجر.</div>';
      renderStrip(counts, totalRows);
      syncBack();
      return;
    }

    var shown = 0;
    if (gv.length) {
      h += '<h2>نفس المنتج في أكثر من متجر</h2>';
      mixGroups(gv, limit).forEach(function (grp) {
        var items = grp[1].slice().sort(function (a, b) { return a[1] - b[1]; });
        var best = items[0][1];
        h += '<div class="card">' + nameBlock(grp[2], grp[0], grp[3]);
        items.forEach(function (it) {
          h += '<div class="row"><span class="store"><b>' + esc(LABEL[it[0]] || it[0]) + '</b>' + (it[2] ? ' · ' + esc(it[2]) : '') + '</span>' +
               '<span class="price' + (it[1] === best ? ' best' : '') + '">' + money(it[1]) + '</span></div>';
        });
        h += '<div class="links">';
        items.forEach(function (it) { h += '<a href="' + esc(linkFor(it[0], it[3])) + '">افتح عند ' + esc(LABEL[it[0]] || it[0]) + '</a>'; });
        h += '</div></div>';
        shown++;
      });
    }
    if (sv.length) {
      h += '<h2>متوفر في متجر واحد</h2>';
      mixByStore(sv, limit).forEach(function (sg) {
        var flyerBadge = sg[8] === 'flyer'
          ? '<span class="flyer">عرض مجلة · ساري حتى ' + esc(shortDate(sg[9])) + '</span>' : '';
        h += '<div class="card">' + nameBlock(sg[5], sg[0], sg[6]) +
             '<div class="row"><span class="store"><b>' + esc(LABEL[sg[1]] || sg[1]) + '</b>' + (sg[3] ? ' · ' + esc(sg[3]) : '') + flyerBadge + '</span><span class="price">' + money(sg[2]) + '</span></div>' +
             '<div class="links"><a href="' + esc(linkFor(sg[1], sg[4])) + '">افتح عند ' + esc(LABEL[sg[1]] || sg[1]) + '</a></div></div>';
        shown++;
      });
    }
    if (gv.length > limit || sv.length > limit || o.length) {
      h += '<button class="more" id="more">عرض المزيد</button>';
    }
    out.innerHTML = h;
    renderStrip(counts, totalRows);
    syncBack();
  }

  function mixByStore(rows, lim) {
    var buckets = {}, order = [], out = [], k;
    rows.forEach(function (r) {
      var st = r[1];
      if (!buckets[st]) { buckets[st] = []; order.push(st); }
      buckets[st].push(r);
    });
    var i = 0, added = true;
    while (added && out.length < lim) {
      added = false;
      for (k = 0; k < order.length && out.length < lim; k++) {
        if (i < buckets[order[k]].length) { out.push(buckets[order[k]][i]); added = true; }
      }
      i++;
    }
    return out;
  }

  function mixGroups(groups, lim) {
    var buckets = {}, order = [], out = [], k;
    groups.forEach(function (g) {
      var key = g[1] && g[1][0] ? g[1][0][0] : '?';
      if (!buckets[key]) { buckets[key] = []; order.push(key); }
      buckets[key].push(g);
    });
    var i = 0, added = true;
    while (added && out.length < lim) {
      added = false;
      for (k = 0; k < order.length && out.length < lim; k++) {
        if (i < buckets[order[k]].length) { out.push(buckets[order[k]][i]); added = true; }
      }
      i++;
    }
    return out;
  }

  /* ---------- events ---------- */

  var timer = null;
  $('q').addEventListener('input', function (e) {
    clearTimeout(timer);
    var v = e.target.value;
    timer = setTimeout(function () { cat = -1; limit = 30; render(v); }, 130);
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var chip = t.closest('[data-store]');
    if (chip) {
      var v = chip.getAttribute('data-store');
      store = store === v ? '' : v;
      limit = 30;
      render($('q').value);
      window.scrollTo(0, 0);
      return;
    }
    var b = t.closest('[data-cat]');
    if (b) {
      cat = parseInt(b.getAttribute('data-cat'), 10);
      store = '';
      limit = 30;
      $('q').value = '';
      render('');
      window.scrollTo(0, 0);
      return;
    }
    if (t.id === 'backcats') { cat = -1; limit = 30; render($('q').value); window.scrollTo(0, 0); return; }
    if (t.id === 'more') { limit += 40; render($('q').value); return; }
  });

  /* ---------- boot ---------- */

  function boot() {
    $('status').textContent = 'جارٍ التحميل…';
    var req = new XMLHttpRequest();
    req.open('GET', 'data.json', true);
    req.onreadystatechange = function () {
      if (req.readyState !== 4) return;
      if (req.status === 200 || req.status === 0) {
        var source = req.getResponseHeader('X-Data-Source');
        var age = parseInt(req.getResponseHeader('X-Data-Age') || '-1', 10);
        load(req.responseText);
        var note = '';
        if (source === 'bundle') {
          note = 'هذه النسخة المرفقة مع التطبيق. افتحه مع اتصال بالإنترنت لتحديث الأسعار.';
        } else if (source === 'cache' && age > 36 * 3600) {
          var days = Math.round(age / 86400);
          note = 'هذه نسخة محفوظة من البيانات منذ ' + days + ' يوم. افتح التطبيق مع اتصال بالإنترنت لتحديثها.';
        }
        if (note) $('stale').innerHTML = '<div class="stale">' + esc(note) + '</div>';
      } else {
        $('status').textContent = 'تعذّر تحميل البيانات.';
      }
    };
    req.send();
  }

  window.MP_load = function (raw, staleNote) {
    load(raw);
    if (staleNote) { $('stale').innerHTML = '<div class="stale">' + esc(staleNote) + '</div>'; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
