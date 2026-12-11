// Larder — parsing helpers: ingredients, quantities, durations, and recipe extraction from web pages.

const FRACTIONS = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5',
  '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };

// canonical unit -> [singular, plural, aliases]
const UNIT_TABLE = {
  tsp: ['tsp', 'tsp', ['teaspoon', 'teaspoons', 'tsp', 'tsps', 'tsp.', 'tspn']],
  tbsp: ['tbsp', 'tbsp', ['tablespoon', 'tablespoons', 'tbsp', 'tbsps', 'tbs', 'tbl', 'tbsp.', 'tbls']],
  cup: ['cup', 'cups', ['cup', 'cups', 'c', 'c.']],
  floz: ['fl oz', 'fl oz', ['fl oz', 'fl. oz', 'fl. oz.', 'fl oz.', 'floz']],
  pint: ['pint', 'pints', ['pint', 'pints', 'pt', 'pt.']],
  quart: ['quart', 'quarts', ['quart', 'quarts', 'qt', 'qt.']],
  gallon: ['gallon', 'gallons', ['gallon', 'gallons', 'gal']],
  ml: ['ml', 'ml', ['ml', 'mls', 'milliliter', 'milliliters', 'millilitre', 'millilitres']],
  cl: ['cl', 'cl', ['cl', 'centiliter', 'centilitre']],
  dl: ['dl', 'dl', ['dl', 'deciliter', 'decilitre']],
  l: ['l', 'l', ['l', 'liter', 'liters', 'litre', 'litres', 'ltr']],
  g: ['g', 'g', ['g', 'gr', 'gram', 'grams', 'gramme', 'grammes']],
  kg: ['kg', 'kg', ['kg', 'kgs', 'kilogram', 'kilograms', 'kilo', 'kilos']],
  oz: ['oz', 'oz', ['oz', 'oz.', 'ounce', 'ounces']],
  lb: ['lb', 'lb', ['lb', 'lbs', 'lb.', 'lbs.', 'pound', 'pounds']],
  pinch: ['pinch', 'pinches', ['pinch', 'pinches']],
  dash: ['dash', 'dashes', ['dash', 'dashes']],
  clove: ['clove', 'cloves', ['clove', 'cloves']],
  can: ['can', 'cans', ['can', 'cans', 'tin', 'tins']],
  jar: ['jar', 'jars', ['jar', 'jars']],
  pkg: ['package', 'packages', ['package', 'packages', 'pkg', 'pkgs', 'packet', 'packets', 'pack', 'packs']],
  slice: ['slice', 'slices', ['slice', 'slices']],
  piece: ['piece', 'pieces', ['piece', 'pieces', 'pc', 'pcs']],
  bunch: ['bunch', 'bunches', ['bunch', 'bunches']],
  handful: ['handful', 'handfuls', ['handful', 'handfuls']],
  sprig: ['sprig', 'sprigs', ['sprig', 'sprigs']],
  stick: ['stick', 'sticks', ['stick', 'sticks']],
  head: ['head', 'heads', ['head', 'heads']],
  sheet: ['sheet', 'sheets', ['sheet', 'sheets']],
};
const UNIT_ALIASES = {};
for (const [key, [, , aliases]] of Object.entries(UNIT_TABLE)) for (const a of aliases) UNIT_ALIASES[a] = key;
const METRIC = new Set(['g', 'kg', 'ml', 'l', 'cl', 'dl']);

const NUM = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)';
const QTY_RE = new RegExp(`^(${NUM})(?:\\s*(?:-|–|—|to)\\s*(${NUM}))?\\s*`, 'i');

export function normalizeFractions(s) {
  return String(s).replace(/(\d)?([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, (_, d, f) => (d ? d + ' ' : '') + FRACTIONS[f])
    .replace(/(\d)\s*⁄\s*(\d)/g, '$1/$2');
}

function toNum(s) {
  s = s.trim().replace(',', '.');
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return +mixed[1] + mixed[2] / mixed[3];
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return frac[2] == 0 ? null : frac[1] / frac[2];
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

/** Parse "1 1/2 cups (200 g) flour, sifted" -> {qty, qtyMax, unit, paren, rest} */
export function parseIngredient(raw) {
  const line = normalizeFractions(String(raw).trim()).replace(/\s+/g, ' ');
  const out = { raw: String(raw).trim(), qty: null, qtyMax: null, unit: null, paren: '', paren2: '', rest: line, header: false };
  if (/^#\s*/.test(line)) return { ...out, header: true, rest: line.replace(/^#\s*/, '') };
  const m = line.match(QTY_RE);
  if (!m) return out;
  const qty = toNum(m[1]);
  if (qty == null) return out;
  out.qty = qty;
  out.qtyMax = m[2] ? toNum(m[2]) : null;
  let rest = line.slice(m[0].length);
  // "x" multiplier e.g. "2 x 400g cans"
  rest = rest.replace(/^x\s+/i, '');
  const pm = rest.match(/^(\([^)]*\))\s*/);
  if (pm) { out.paren = pm[1]; rest = rest.slice(pm[0].length); }
  const um = rest.match(/^(fl\.?\s*oz\.?|[a-zA-Z]+\.?)(?=[\s,)]|$)/);
  if (um) {
    const tok = um[1];
    let key = null;
    if (tok === 't') key = 'tsp';
    else if (tok === 'T') key = 'tbsp';
    else key = UNIT_ALIASES[tok.toLowerCase().replace(/\s+/g, ' ')] || UNIT_ALIASES[tok.toLowerCase().replace(/\.$/, '')] || null;
    if (key) { out.unit = key; rest = rest.slice(um[0].length).trim(); }
  }
  const pm2 = out.unit && rest.match(/^(\([^)]*\))\s*/);
  if (pm2) { out.paren2 = pm2[1]; rest = rest.slice(pm2[0].length); }
  out.rest = rest.replace(/^of\s+/i, '');
  return out;
}

const NICE = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];

export function formatQty(n, unit) {
  if (n == null || isNaN(n)) return '';
  if (METRIC.has(unit)) {
    if (n >= 100) return String(Math.round(n / 5) * 5);
    if (n >= 10) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }
  let whole = Math.floor(n);
  const frac = n - whole;
  let best = null;
  for (const [v, glyph] of NICE) if (Math.abs(frac - v) < 0.04) { best = [v, glyph]; break; }
  if (best) {
    if (best[0] === 1) { whole += 1; best = [0, '']; }
    if (!best[1]) return String(whole);
    return (whole ? String(whole) : '') + best[1];
  }
  return String(Math.round(n * 100) / 100);
}

export function unitLabel(unit, qty) {
  if (!unit) return '';
  const [s, p] = UNIT_TABLE[unit];
  return qty != null && qty > 1 ? p : s;
}

/** Render an ingredient line, scaled by factor. Returns {header, html-safe parts} as plain text pieces. */
export function scaleIngredient(raw, factor = 1) {
  const p = parseIngredient(raw);
  if (p.header) return { header: true, text: p.rest };
  if (p.qty == null) return { qtyText: '', text: p.rest };
  const q = p.qty * factor;
  const qm = p.qtyMax != null ? p.qtyMax * factor : null;
  const u = unitLabel(p.unit, qm ?? q);
  const scaleParen = str => (factor === 1 || !str) ? str : str.replace(/(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)?/g, (all, n, un) => {
    const key = un ? UNIT_ALIASES[un.toLowerCase()] : null;
    return formatQty(parseFloat(n.replace(',', '.')) * factor, key) + (un ? ' ' + un : '');
  });
  const qtyText = [formatQty(q, p.unit) + (qm != null ? '–' + formatQty(qm, p.unit) : ''), p.paren, u, scaleParen(p.paren2)].filter(Boolean).join(' ');
  return { qtyText, text: p.rest };
}

// ---------- shopping-list helpers

const PREP_WORDS = /\b(fresh(ly)?|large|small|medium|finely|roughly|coarsely|thinly|chopped|diced|minced|sliced|grated|peeled|crushed|ground|softened|melted|room temperature|to taste|divided|optional|packed|heaping|level|cubed|halved|quartered|trimmed|rinsed|drained|boneless|skinless|extra[- ]virgin|about|approx\.?|plus more|for serving|for garnish)\b/gi;

export function baseName(rest) {
  let n = String(rest).toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/,|;| - | – /)[0]
    .replace(PREP_WORDS, ' ')
    .replace(/\b(and|or|of)\s*$/, '')
    .replace(/[^a-zà-ÿ' -]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  n = n.replace(/^(of|a|an|the)\s+/, '');
  return singular(n) || String(rest).trim().toLowerCase();
}

function singular(n) {
  const words = n.split(' ');
  let last = words.pop() || '';
  if (/(tomato|potato)es$/.test(last)) last = last.slice(0, -2);
  else if (/ies$/.test(last) && last.length > 4) last = last.slice(0, -3) + 'y';
  else if (/(ch|sh|ss|x)es$/.test(last)) last = last.slice(0, -2);
  else if (/[^su]s$/.test(last) && last.length > 3) last = last.slice(0, -1);
  words.push(last);
  return words.join(' ').trim();
}

const CATEGORIES = [
  ['Spices & Seasonings', /\b(salt|black pepper|peppercorn|cumin|paprika|cinnamon|nutmeg|oregano|thyme dried|dried|chili powder|chilli flakes|red pepper flake|chil+i flake|cayenne|turmeric|coriander seed|curry powder|garam masala|bay lea|clove|cardamom|allspice|vanilla|seasoning|spice|za'?atar|sumac|five spice|fennel seed|mustard seed|smoked)\b/],
  ['Meat & Fish', /\b(chicken|beef|pork|lamb|turkey|bacon|sausage|chorizo|ham|prosciutto|mince|steak|duck|veal|salmon|tuna|cod|prawn|shrimp|fish|anchov|mussel|clam|scallop|crab|lobster|haddock|tilapia|halibut|sardine)\b/],
  ['Dairy & Eggs', /\b(milk|butter|cream|cheese|parmesan|mozzarella|cheddar|feta|ricotta|yogurt|yoghurt|egg|crème|creme|buttermilk|ghee|mascarpone|halloumi|pecorino|gruyere|brie)\b/],
  ['Produce', /\b(onion|shallot|garlic|ginger|tomato|potato|sweet potato|carrot|celery|bell pepper|red pepper|green pepper|jalape|chili|chilli|lettuce|spinach|kale|cabbage|broccoli|cauliflower|zucchini|courgette|eggplant|aubergine|cucumber|mushroom|avocado|lemon|lime|orange|apple|pear|banana|berr|grape|mango|pineapple|peach|plum|cherr|herb|basil|parsley|cilantro|coriander|mint|dill|rosemary|thyme|sage|chive|scallion|spring onion|leek|squash|pumpkin|corn|pea|green bean|asparagus|beet|radish|arugula|rocket|fennel|lemongrass)\b/],
  ['Bakery', /\b(bread|baguette|bun|roll|tortilla|pita|naan|brioche|croissant|sourdough|wrap)\b/],
  ['Frozen', /\b(frozen|ice cream)\b/],
  ['Pantry', /\b(flour|sugar|rice|pasta|spaghetti|penne|noodle|oil|vinegar|stock|broth|bean|lentil|chickpea|tomato paste|passata|canned|tin|soy sauce|honey|maple|syrup|oat|quinoa|couscous|baking|yeast|cocoa|chocolate|nut|almond|walnut|pecan|cashew|peanut|seed|raisin|mustard|ketchup|mayo|sauce|paste|coconut milk|cornstarch|cornflour|breadcrumb|panko|cracker|wine|tahini|jam)\b/],
];
export const CATEGORY_ORDER = ['Produce', 'Meat & Fish', 'Dairy & Eggs', 'Bakery', 'Pantry', 'Spices & Seasonings', 'Frozen', 'Other'];

export function categorize(name) {
  const n = ' ' + String(name).toLowerCase() + ' ';
  if (/\b(tomato paste|canned tomato|tinned tomato|coconut milk|soy sauce|chili sauce|vegetable stock|chicken stock|chicken broth|beef stock|peanut butter|garlic powder|onion powder|ginger powder|ground ginger)\b/.test(n)) return /powder|ground/.test(n) ? 'Spices & Seasonings' : 'Pantry';
  for (const [cat, re] of CATEGORIES) if (re.test(n)) return cat;
  return 'Other';
}

// ---------- durations

export function parseDuration(iso) {
  if (!iso) return null;
  if (typeof iso === 'number') return iso;
  const m = String(iso).match(/P(?:(\d+)D)?T?(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+)S)?/i);
  if (!m || !m[0] || m[0] === 'P' || m[0] === 'PT') {
    const n = parseInt(iso, 10);
    return isNaN(n) ? null : n;
  }
  const mins = (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) + Math.round((+m[4] || 0) / 60);
  return mins || null;
}

export function formatMinutes(m) {
  if (!m) return '';
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${r} min`;
}

// ---------- recipe extraction from HTML

function cleanText(s) {
  if (s == null) return '';
  const doc = new DOMParser().parseFromString('<body>' + String(s) + '</body>', 'text/html');
  return (doc.body.textContent || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
}

function findRecipeNode(j) {
  if (!j) return null;
  if (Array.isArray(j)) { for (const x of j) { const r = findRecipeNode(x); if (r) return r; } return null; }
  if (typeof j !== 'object') return null;
  const types = [].concat(j['@type'] || []);
  if (types.some(t => String(t).toLowerCase() === 'recipe')) return j;
  for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const r = findRecipeNode(j[k]);
    if (r) return r;
  }
  return null;
}

function pickImage(img, base) {
  if (!img) return '';
  if (Array.isArray(img)) img = img[img.length > 1 ? img.length - 1 : 0] ?? img[0];
  if (typeof img === 'object') img = img.url || img.contentUrl || img['@id'] || '';
  try { return img ? new URL(img, base).href : ''; } catch { return ''; }
}

function stepsFrom(ins) {
  const out = [];
  const walk = x => {
    if (!x) return;
    if (typeof x === 'string') {
      const text = x.includes('<') ? x.replace(/<\/(p|li|div)>|<br\s*\/?>/gi, '\n') : x;
      text.split(/\n+/).map(cleanText).filter(Boolean).forEach(s => out.push(s));
      return;
    }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    const t = [].concat(x['@type'] || []);
    if (t.includes('HowToSection')) {
      if (x.name) out.push('# ' + cleanText(x.name));
      walk(x.itemListElement);
      return;
    }
    if (x.itemListElement) { walk(x.itemListElement); return; }
    const txt = x.text || x.description || x.name;
    if (txt) out.push(cleanText(txt));
  };
  walk(ins);
  return out.filter(Boolean);
}

function yieldToServings(y) {
  if (y == null) return null;
  const arr = [].concat(y);
  for (const v of arr) {
    const m = String(v).match(/\d+/);
    if (m) return parseInt(m[0], 10);
  }
  return null;
}

function listify(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v.flatMap(listify);
  return String(v).split(',').map(s => cleanText(s)).filter(Boolean);
}

export function extractRecipe(html, pageUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let node = null;
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let txt = s.textContent.trim();
    let j = null;
    try { j = JSON.parse(txt); } catch {
      try { j = JSON.parse(txt.replace(/[\u0000-\u001f]+/g, ' ')); } catch { /* skip */ }
    }
    node = findRecipeNode(j);
    if (node) break;
  }
  const meta = p => doc.querySelector(`meta[property="${p}"], meta[name="${p}"]`)?.getAttribute('content') || '';
  let host = '';
  try { host = new URL(pageUrl).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  const r = {
    title: '', description: '', image: '', servings: null, prepMin: null, cookMin: null, totalMin: null,
    ingredients: [], steps: [], sourceUrl: pageUrl || '', sourceName: meta('og:site_name') || host, tags: [],
  };
  if (node) {
    r.title = cleanText(node.name);
    r.description = cleanText(node.description);
    r.image = pickImage(node.image, pageUrl);
    r.servings = yieldToServings(node.recipeYield);
    r.prepMin = parseDuration(node.prepTime);
    r.cookMin = parseDuration(node.cookTime);
    r.totalMin = parseDuration(node.totalTime);
    r.ingredients = [].concat(node.recipeIngredient || node.ingredients || []).map(cleanText).filter(Boolean);
    r.steps = stepsFrom(node.recipeInstructions);
    r.tags = [...new Set([...listify(node.recipeCategory), ...listify(node.recipeCuisine)])].slice(0, 6);
    if (node.author) {
      const a = [].concat(node.author)[0];
      const name = typeof a === 'string' ? a : a?.name;
      if (name && !r.sourceName) r.sourceName = cleanText(name);
    }
  }
  // Microdata fallback
  if (!r.ingredients.length) {
    const scope = doc.querySelector('[itemtype*="schema.org/Recipe" i]') || doc;
    r.ingredients = [...scope.querySelectorAll('[itemprop="recipeIngredient"], [itemprop="ingredients"]')].map(e => cleanText(e.textContent)).filter(Boolean);
    if (!r.steps.length) {
      const ins = [...scope.querySelectorAll('[itemprop="recipeInstructions"]')];
      r.steps = ins.flatMap(e => {
        const lis = e.querySelectorAll('li');
        return lis.length ? [...lis].map(li => cleanText(li.textContent)) : e.innerText?.split('\n') || [cleanText(e.textContent)];
      }).map(cleanText).filter(Boolean);
    }
    if (!r.title) r.title = cleanText(scope.querySelector('[itemprop="name"]')?.textContent);
  }
  // Generic class-name heuristic fallback
  if (!r.ingredients.length) {
    const ingEl = [...doc.querySelectorAll('[class*="ingredient" i], [id*="ingredient" i]')].find(e => e.querySelectorAll('li').length >= 2);
    if (ingEl) r.ingredients = [...ingEl.querySelectorAll('li')].map(li => cleanText(li.textContent)).filter(Boolean);
  }
  if (!r.steps.length) {
    const stEl = [...doc.querySelectorAll('[class*="instruction" i], [class*="direction" i], [class*="method" i], [id*="instruction" i], [id*="direction" i], [id*="method" i]')]
      .find(e => e.querySelectorAll('li, p').length >= 2);
    if (stEl) {
      const items = stEl.querySelectorAll('li').length ? stEl.querySelectorAll('li') : stEl.querySelectorAll('p');
      r.steps = [...items].map(li => cleanText(li.textContent)).filter(Boolean);
    }
  }
  if (!r.title) r.title = cleanText(meta('og:title') || doc.title);
  if (!r.image) r.image = pickImage(meta('og:image'), pageUrl);
  if (!r.description) r.description = cleanText(meta('og:description') || meta('description'));
  if (r.description.length > 400) r.description = r.description.slice(0, 397) + '…';
  return r;
}

/** Turn pasted free text into a recipe draft. */
export function parseRecipeText(text) {
  const lines = String(text).replace(/\r/g, '').split('\n').map(l => l.trim());
  const nonEmpty = lines.filter(Boolean);
  const r = { title: '', ingredients: [], steps: [], servings: null, notes: '' };
  if (!nonEmpty.length) return r;
  const ingIdx = lines.findIndex(l => /^ingredients?\s*:?$/i.test(l));
  const stIdx = lines.findIndex(l => /^(instructions|directions|method|steps|preparation|how to make( it)?)\s*:?$/i.test(l));
  const firstHeading = Math.min(...[ingIdx, stIdx].filter(i => i >= 0), Infinity);
  r.title = (firstHeading > 0 ? lines.slice(0, firstHeading).find(Boolean) : null) || nonEmpty[0];
  const stripBullet = l => l.replace(/^([-*•·▢□☐]|\d+[.)])\s*/, '').trim();
  const sv = String(text).match(/(?:serves|servings|yield|makes)\s*:?\s*(\d+)/i);
  if (sv) r.servings = +sv[1];
  if (ingIdx >= 0 || stIdx >= 0) {
    const end = (start, other) => (other > start ? other : lines.length);
    if (ingIdx >= 0) r.ingredients = lines.slice(ingIdx + 1, end(ingIdx, stIdx)).filter(Boolean).map(l => l.replace(/^([-*•·▢□☐])\s*/, '').trim());
    if (stIdx >= 0) r.steps = lines.slice(stIdx + 1, end(stIdx, ingIdx)).filter(Boolean).map(stripBullet).filter(Boolean);
  } else {
    for (const l of nonEmpty.slice(1)) {
      const s = l.replace(/^([-*•·▢□☐])\s*/, '');
      if (parseIngredient(s).qty != null && s.length < 90 && !r.steps.length) r.ingredients.push(s);
      else r.steps.push(stripBullet(l));
    }
  }
  return r;
}

/** Find durations mentioned in a step, e.g. "simmer for 10-12 minutes" -> [{label, seconds}] */
export function findTimers(step) {
  const out = [];
  const re = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?))?\s*(hours?|hrs?|h\b|minutes?|mins?|seconds?|secs?)/gi;
  let m;
  while ((m = re.exec(step))) {
    const n = parseFloat((m[2] || m[1]).replace(',', '.'));
    const u = m[3].toLowerCase();
    const mult = u.startsWith('h') ? 3600 : u.startsWith('s') ? 1 : 60;
    out.push({ label: m[0].trim(), seconds: Math.round(n * mult) });
  }
  return out;
}
