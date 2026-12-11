// Larder — a personal recipe keeper, meal planner and shopping list.
import {
  parseIngredient, scaleIngredient, formatQty, unitLabel, baseName, categorize, CATEGORY_ORDER,
  formatMinutes, extractRecipe, parseRecipeText, findTimers,
} from './parse.js';
import { sampleRecipes } from './samples.js';

// ---------------------------------------------------------------- utils
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startOfWeek = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
const SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const ICON = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 5 6.3 5c2 0 3.3 1.1 4.1 2.3h3.2C14.4 6.1 15.7 5 17.7 5 21 5 22.8 8.3 21.2 11.4 19 15.6 12 20 12 20z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M15.5 5.6a3.2 3.2 0 010 6M17.5 14.3c1.6.7 2.7 2.3 3 4.7"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M3.5 4.5h2.2l2 10.5h10.6l1.9-7.5H6.6"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9.5M9.5 3.5h5"/></svg>',
};

// ---------------------------------------------------------------- store
const KEY = 'larder:v1';
const defaults = () => ({ version: 1, recipes: [], plan: {}, list: [], settings: { proxy: '' } });
let S = load();

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.recipes)) return { ...defaults(), ...d, settings: { ...defaults().settings, ...d.settings } };
  } catch { /* fresh start */ }
  const d = defaults();
  d.recipes = sampleRecipes().map(r => normalizeRecipe(r));
  return d;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast('Storage is full. Remove some photos or export a backup.', 'error'); }
}
function normalizeRecipe(r) {
  const now = Date.now();
  return {
    id: r.id || uid(), title: (r.title || 'Untitled recipe').trim(), description: r.description || '',
    image: r.image || '', servings: +r.servings || 4, prepMin: +r.prepMin || null, cookMin: +r.cookMin || null,
    totalMin: +r.totalMin || null, ingredients: (r.ingredients || []).filter(Boolean), steps: (r.steps || []).filter(Boolean),
    notes: r.notes || '', sourceUrl: r.sourceUrl || '', sourceName: r.sourceName || '',
    tags: [...new Set((r.tags || []).map(t => String(t).trim()).filter(Boolean))], favorite: !!r.favorite,
    createdAt: r.createdAt || now, updatedAt: now, cookedCount: r.cookedCount || 0, lastCooked: r.lastCooked || null,
  };
}
const getRecipe = id => S.recipes.find(r => r.id === id);
const totalTime = r => r.totalMin || ((r.prepMin || 0) + (r.cookMin || 0)) || null;
const allTags = () => [...new Set(S.recipes.flatMap(r => r.tags))].sort((a, b) => a.localeCompare(b));

// ---------------------------------------------------------------- ui state
const ui = { q: '', tag: '', sort: 'recent', servings: {}, checked: {}, weekStart: startOfWeek(new Date()), draft: null, cook: null };

// ---------------------------------------------------------------- toast & modal
function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3000);
}

function openModal(html, { onMount, wide } = {}) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <button class="icon-btn modal-x" data-act="close-modal" aria-label="Close">${ICON.close}</button>${html}</div>`;
  wrap.addEventListener('click', e => { if (e.target === wrap) closeModal(); });
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  onMount?.(wrap.querySelector('.modal'));
  return wrap;
}
function closeModal() { $$('.modal-wrap').forEach(m => m.remove()); }

function confirmBox(msg, okLabel = 'Delete') {
  return new Promise(res => {
    openModal(`<h3>${esc(msg)}</h3><div class="row end gap"><button class="btn ghost" data-c="0">Cancel</button><button class="btn danger" data-c="1">${esc(okLabel)}</button></div>`, {
      onMount: m => m.addEventListener('click', e => {
        const b = e.target.closest('[data-c]');
        if (b) { closeModal(); res(b.dataset.c === '1'); }
      }),
    });
  });
}

// ---------------------------------------------------------------- router
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
window.addEventListener('hashchange', route);

function route() {
  const [page = 'recipes', id] = location.hash.replace(/^#\/?/, '').split('/');
  stopCook(page === 'cook');
  $$('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === (['recipe', 'edit', 'new'].includes(page) ? 'recipes' : page)));
  document.body.dataset.page = page;
  const view = $('#view');
  const views = { recipes: viewLibrary, recipe: viewRecipe, edit: viewEditor, new: viewEditor, plan: viewPlan, list: viewList, settings: viewSettings, cook: viewCook };
  (views[page] || viewLibrary)(view, id ? decodeURIComponent(id) : undefined);
  if (page !== 'cook') window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- library
function viewLibrary(el) {
  const tags = allTags();
  el.innerHTML = `
  <header class="topbar">
    <div><p class="eyebrow">${S.recipes.length} recipe${S.recipes.length === 1 ? '' : 's'}</p><h1>Your recipes</h1></div>
    <button class="btn primary" data-act="add">${ICON.plus}<span>Add recipe</span></button>
  </header>
  <div class="searchbar">${ICON.search}<input id="q" type="search" placeholder="Search recipes, ingredients, tags" value="${esc(ui.q)}" autocomplete="off"></div>
  <div class="chips" id="chips">
    <button class="chip ${!ui.tag ? 'on' : ''}" data-tag="">All</button>
    <button class="chip ${ui.tag === '♥' ? 'on' : ''}" data-tag="♥">♥ Favourites</button>
    ${tags.map(t => `<button class="chip ${ui.tag === t ? 'on' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}
    <select id="sort" class="chip-select" aria-label="Sort">
      ${[['recent', 'Recently added'], ['az', 'A–Z'], ['quick', 'Quickest'], ['cooked', 'Most cooked']].map(([v, l]) => `<option value="${v}" ${ui.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select>
  </div>
  <div id="grid" class="grid"></div>`;
  renderGrid();
  $('#q').addEventListener('input', e => { ui.q = e.target.value; renderGrid(); });
  $('#sort').addEventListener('change', e => { ui.sort = e.target.value; renderGrid(); });
  $('#chips').addEventListener('click', e => {
    const c = e.target.closest('[data-tag]');
    if (!c) return;
    ui.tag = c.dataset.tag;
    $$('#chips .chip').forEach(x => x.classList.toggle('on', x === c));
    renderGrid();
  });
}

function thumb(r, cls = 'thumb') {
  if (r.image) return `<div class="${cls}"><img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('noimg');this.remove()"><span class="ph">${esc(initials(r.title))}</span></div>`;
  return `<div class="${cls} noimg"><span class="ph">${esc(initials(r.title))}</span></div>`;
}
const initials = t => (t || '?').split(/\s+/).filter(w => /^[a-z0-9]/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('');
function hue(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }

function renderGrid() {
  const q = ui.q.trim().toLowerCase();
  let list = S.recipes.filter(r => {
    if (ui.tag === '♥' && !r.favorite) return false;
    if (ui.tag && ui.tag !== '♥' && !r.tags.includes(ui.tag)) return false;
    if (!q) return true;
    return [r.title, r.description, r.sourceName, ...r.tags, ...r.ingredients].join(' ').toLowerCase().includes(q);
  });
  const sorters = {
    recent: (a, b) => b.createdAt - a.createdAt,
    az: (a, b) => a.title.localeCompare(b.title),
    quick: (a, b) => (totalTime(a) || 9999) - (totalTime(b) || 9999),
    cooked: (a, b) => b.cookedCount - a.cookedCount,
  };
  list.sort(sorters[ui.sort]);
  const grid = $('#grid');
  if (!list.length) {
    grid.innerHTML = S.recipes.length
      ? `<div class="empty"><p>No recipes match.</p></div>`
      : `<div class="empty"><h3>Your recipe box is empty</h3><p>Paste a link from any recipe site and Larder pulls out the ingredients and steps for you.</p><button class="btn primary" data-act="add">${ICON.plus}<span>Add your first recipe</span></button></div>`;
    return;
  }
  grid.innerHTML = list.map(r => `
    <a class="card" href="#/recipe/${r.id}" style="--h:${hue(r.title)}">
      ${thumb(r)}
      ${r.favorite ? `<span class="fav-dot" aria-label="Favourite">${ICON.heart}</span>` : ''}
      <div class="card-body">
        <h3>${esc(r.title)}</h3>
        <p class="meta">${[totalTime(r) ? formatMinutes(totalTime(r)) : '', r.sourceName].filter(Boolean).map(esc).join(' · ')}</p>
      </div>
    </a>`).join('');
}

// ---------------------------------------------------------------- add recipe
function openAddSheet(prefillUrl = '') {
  openModal(`
    <h2>Add a recipe</h2>
    <form id="import-form" class="stack">
      <label class="field"><span>Paste a link to a recipe</span>
        <div class="row gap"><input id="imp-url" type="url" inputmode="url" placeholder="https://…" value="${esc(prefillUrl)}" required>
        <button class="btn primary" id="imp-go">Import</button></div>
      </label>
      <p class="hint" id="imp-status">Works with most recipe sites and blogs.</p>
    </form>
    <div class="divider"><span>or</span></div>
    <div class="row gap wrap">
      <button class="btn" data-act="paste-text">Paste recipe text</button>
      <button class="btn" data-act="new-blank">Write it myself</button>
    </div>`, {
    onMount: m => {
      const input = $('#imp-url', m);
      if (!prefillUrl) setTimeout(() => input.focus(), 50);
      $('#import-form', m).addEventListener('submit', async e => {
        e.preventDefault();
        await doImport(input.value.trim(), m);
      });
      if (prefillUrl) doImport(prefillUrl, m);
    },
  });
}

async function doImport(url, m) {
  const status = $('#imp-status', m), btn = $('#imp-go', m);
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const dup = S.recipes.find(r => r.sourceUrl && r.sourceUrl.replace(/[?#].*$/, '') === url.replace(/[?#].*$/, ''));
  if (dup) { closeModal(); toast('You already saved this one'); go('#/recipe/' + dup.id); return; }
  btn.disabled = true;
  status.className = 'hint loading';
  status.textContent = 'Fetching the page…';
  try {
    const html = await fetchPage(url, msg => { status.textContent = msg; });
    status.textContent = 'Reading the recipe…';
    const data = extractRecipe(html, url);
    if (!data.ingredients.length && !data.steps.length) throw new Error('nf');
    const r = normalizeRecipe(data);
    S.recipes.unshift(r);
    save();
    closeModal();
    toast('Recipe saved');
    go('#/recipe/' + r.id);
  } catch (err) {
    btn.disabled = false;
    status.className = 'hint error';
    status.innerHTML = err.message === 'nf'
      ? 'Couldn’t find a recipe on that page. Try <button class="linklike" data-act="paste-text">pasting the text</button> instead.'
      : 'Couldn’t reach that page. Check the link, or <button class="linklike" data-act="paste-text">paste the recipe text</button>.';
  }
}

function proxyUrls(url) {
  const enc = encodeURIComponent(url);
  const custom = S.settings.proxy?.trim();
  const list = [];
  if (custom) list.push(custom.includes('{url}') ? custom.replace('{url}', enc) : custom + enc);
  list.push(`https://api.allorigins.win/raw?url=${enc}`, `https://corsproxy.io/?url=${enc}`, `https://api.codetabs.com/v1/proxy?quest=${enc}`);
  return list;
}

async function fetchPage(url, onStatus) {
  const tries = [url, ...proxyUrls(url)];
  for (let i = 0; i < tries.length; i++) {
    if (i > 0) onStatus?.(`Fetching the page… (route ${i + 1} of ${tries.length})`);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(tries[i], { signal: ctrl.signal, credentials: 'omit' });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text = await res.text();
      if (text.length > 500 && /<html|<head|<script/i.test(text)) return text;
    } catch { /* try next */ }
  }
  throw new Error('fetch');
}

function openPasteSheet() {
  openModal(`
    <h2>Paste a recipe</h2>
    <p class="hint">Paste the whole thing: title, ingredients and steps. Headings like “Ingredients” and “Method” help.</p>
    <textarea id="paste" rows="12" placeholder="Grandma’s Pancakes&#10;&#10;Ingredients&#10;1 1/2 cups flour&#10;2 eggs&#10;…&#10;&#10;Method&#10;Whisk everything together…"></textarea>
    <div class="row end gap"><button class="btn primary" id="paste-go">Continue</button></div>`, {
    wide: true,
    onMount: m => {
      setTimeout(() => $('#paste', m).focus(), 50);
      $('#paste-go', m).addEventListener('click', () => {
        const txt = $('#paste', m).value;
        if (!txt.trim()) return;
        ui.draft = parseRecipeText(txt);
        closeModal();
        go('#/new');
      });
    },
  });
}

// ---------------------------------------------------------------- recipe detail
function viewRecipe(el, id) {
  const r = getRecipe(id);
  if (!r) { el.innerHTML = `<div class="empty"><p>That recipe isn’t here anymore.</p><a class="btn" href="#/recipes">Back to recipes</a></div>`; return; }
  const servings = ui.servings[id] ?? r.servings;
  const factor = servings / (r.servings || 1);
  const checked = ui.checked[id] ||= new Set();
  const host = (() => { try { return new URL(r.sourceUrl).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  let n = 0;
  el.innerHTML = `
  <article class="recipe" style="--h:${hue(r.title)}">
    <div class="hero">
      ${thumb(r, 'hero-img')}
      <a class="icon-btn floating back" href="#/recipes" aria-label="Back">${ICON.back}</a>
      <div class="hero-tools">
        <button class="icon-btn ${r.favorite ? 'faved' : ''}" data-act="fav" data-id="${r.id}" aria-label="Favourite" aria-pressed="${r.favorite}">${ICON.heart}</button>
        <a class="icon-btn" href="#/edit/${r.id}" aria-label="Edit">${ICON.edit}</a>
        <button class="icon-btn" data-act="share-recipe" data-id="${r.id}" aria-label="Share">${ICON.share}</button>
      </div>
    </div>
    <div class="recipe-head">
      ${r.tags.length ? `<p class="eyebrow">${r.tags.map(esc).join(' · ')}</p>` : ''}
      <h1>${esc(r.title)}</h1>
      ${r.description ? `<p class="lede">${esc(r.description)}</p>` : ''}
      <div class="facts">
        ${r.prepMin ? `<span>${ICON.clock}Prep ${formatMinutes(r.prepMin)}</span>` : ''}
        ${r.cookMin ? `<span>${ICON.clock}Cook ${formatMinutes(r.cookMin)}</span>` : ''}
        ${!r.prepMin && !r.cookMin && totalTime(r) ? `<span>${ICON.clock}${formatMinutes(totalTime(r))}</span>` : ''}
        ${r.sourceUrl ? `<a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener">${ICON.link}${esc(r.sourceName || host)}</a>` : r.sourceName ? `<span>${esc(r.sourceName)}</span>` : ''}
        ${r.cookedCount ? `<span>${ICON.check}Cooked ${r.cookedCount}×</span>` : ''}
      </div>
      <div class="actions">
        <a class="btn primary" href="#/cook/${r.id}">${ICON.play}<span>Cook</span></a>
        <button class="btn" data-act="plan-recipe" data-id="${r.id}">${ICON.cal}<span>Plan</span></button>
        <button class="btn" data-act="list-recipe" data-id="${r.id}">${ICON.cart}<span>Shop</span></button>
      </div>
    </div>
    <div class="recipe-body">
      <section class="ingredients">
        <div class="section-head">
          <h2>Ingredients</h2>
          <div class="stepper" aria-label="Servings">
            <button data-act="serv" data-d="-1" aria-label="Fewer servings">−</button>
            <span>${ICON.users}<b>${servings}</b></span>
            <button data-act="serv" data-d="1" aria-label="More servings">+</button>
          </div>
        </div>
        ${factor !== 1 ? `<p class="hint">Scaled from ${r.servings} servings · <button class="linklike" data-act="serv-reset">reset</button></p>` : ''}
        <ul class="ing-list">
          ${r.ingredients.map((line, i) => {
            const s = scaleIngredient(line, factor);
            if (s.header) return `<li class="ing-head">${esc(s.text)}</li>`;
            return `<li class="${checked.has(i) ? 'done' : ''}" data-act="tick" data-i="${i}"><span class="box">${ICON.check}</span><span>${s.qtyText ? `<b>${esc(s.qtyText)}</b> ` : ''}${esc(s.text)}</span></li>`;
          }).join('')}
        </ul>
      </section>
      <section class="method">
        <h2>Method</h2>
        <ol class="steps">
          ${r.steps.map(st => st.startsWith('# ') ? `<li class="step-head">${esc(st.slice(2))}</li>` : `<li><span class="num">${++n}</span><p>${esc(st)}</p></li>`).join('')}
        </ol>
        ${r.notes ? `<h2>Notes</h2><p class="notes">${esc(r.notes).replace(/\n/g, '<br>')}</p>` : ''}
        <div class="row gap wrap foot-actions">
          <button class="btn ghost" data-act="cooked" data-id="${r.id}">${ICON.check}<span>I made this</span></button>
          <button class="btn ghost danger-text" data-act="delete" data-id="${r.id}">${ICON.trash}<span>Delete</span></button>
        </div>
      </section>
    </div>
  </article>`;
}

function scaledLinesFor(r, servings) {
  const factor = servings / (r.servings || 1);
  return r.ingredients.filter(l => !l.startsWith('#')).map(l => {
    const p = parseIngredient(l);
    return { ...p, qty: p.qty != null ? p.qty * factor : null, qtyMax: p.qtyMax != null ? p.qtyMax * factor : null };
  });
}

function addToList(r, servings) {
  let added = 0;
  for (const p of scaledLinesFor(r, servings)) {
    const name = baseName(p.rest);
    if (!name || /^(water|ice|salt and pepper|salt & pepper)$/.test(name)) continue;
    const existing = S.list.find(it => !it.checked && it.key === name && it.unit === p.unit && (it.qty == null) === (p.qty == null));
    if (existing) {
      if (p.qty != null) existing.qty += p.qtyMax ?? p.qty;
      if (!existing.from.includes(r.title)) existing.from.push(r.title);
    } else {
      S.list.push({ id: uid(), key: name, name, qty: p.qty != null ? (p.qtyMax ?? p.qty) : null, unit: p.unit, cat: categorize(name), from: [r.title], checked: false, note: p.rest });
    }
    added++;
  }
  save();
  return added;
}

function openPlanSheet(r) {
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  let sel = dayKey(today);
  openModal(`
    <h2>Plan “${esc(r.title)}”</h2>
    <div class="day-picker">${days.map((d, i) => `<button class="day ${i === 0 ? 'on' : ''}" data-day="${dayKey(d)}"><small>${i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' })}</small><b>${d.getDate()}</b></button>`).join('')}</div>
    <div class="row gap wrap">
      <label class="field grow"><span>Meal</span><select id="pl-slot">${SLOTS.map(s => `<option ${s === 'Dinner' ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="field"><span>Servings</span><input id="pl-serv" type="number" min="1" max="99" value="${ui.servings[r.id] ?? r.servings}"></label>
    </div>
    <label class="check"><input type="checkbox" id="pl-shop"> Also add ingredients to my shopping list</label>
    <div class="row end"><button class="btn primary" id="pl-go">Add to plan</button></div>`, {
    onMount: m => {
      $('.day-picker', m).addEventListener('click', e => {
        const b = e.target.closest('.day');
        if (!b) return;
        sel = b.dataset.day;
        $$('.day', m).forEach(x => x.classList.toggle('on', x === b));
      });
      $('#pl-go', m).addEventListener('click', () => {
        const servings = Math.max(1, +$('#pl-serv', m).value || r.servings);
        (S.plan[sel] ||= []).push({ id: uid(), recipeId: r.id, slot: $('#pl-slot', m).value, servings });
        if ($('#pl-shop', m).checked) addToList(r, servings);
        save();
        closeModal();
        toast(`Planned for ${fromKey(sel).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`);
      });
    },
  });
}

async function shareRecipe(r) {
  const text = `${r.title}\n\nIngredients\n${r.ingredients.map(l => l.startsWith('#') ? '\n' + l.slice(1).trim() : '• ' + l).join('\n')}\n\nMethod\n${r.steps.filter(s => !s.startsWith('#')).map((s, i) => `${i + 1}. ${s}`).join('\n')}${r.sourceUrl ? '\n\n' + r.sourceUrl : ''}`;
  if (navigator.share) { try { await navigator.share({ title: r.title, text }); return; } catch { return; } }
  await copyText(text);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
  catch { toast('Couldn’t copy', 'error'); }
}

// ---------------------------------------------------------------- editor
function viewEditor(el, id) {
  const existing = id ? getRecipe(id) : null;
  const r = existing || { ...{ title: '', servings: 4, ingredients: [], steps: [], tags: [] }, ...(ui.draft || {}) };
  ui.draft = null;
  el.innerHTML = `
  <header class="topbar">
    <div class="row gap"><a class="icon-btn" href="${existing ? '#/recipe/' + existing.id : '#/recipes'}" aria-label="Back">${ICON.back}</a><h1>${existing ? 'Edit recipe' : 'New recipe'}</h1></div>
    <button class="btn primary" form="editor">Save</button>
  </header>
  <form id="editor" class="editor">
    <div class="photo-field">
      <div class="photo-preview" id="photo-prev">${r.image ? `<img src="${esc(r.image)}" alt="">` : '<span>No photo</span>'}</div>
      <div class="stack grow">
        <label class="field"><span>Photo link</span><input name="image" type="url" value="${esc(r.image?.startsWith('data:') ? '' : r.image)}" placeholder="https://…"></label>
        <div class="row gap wrap"><label class="btn small">Upload photo<input type="file" accept="image/*" id="photo-file" hidden></label>
        <button type="button" class="btn small ghost" id="photo-clear">Remove</button></div>
      </div>
    </div>
    <label class="field"><span>Title</span><input name="title" required value="${esc(r.title)}" placeholder="e.g. Sunday roast chicken"></label>
    <label class="field"><span>Short description</span><textarea name="description" rows="2">${esc(r.description)}</textarea></label>
    <div class="row gap wrap">
      <label class="field"><span>Servings</span><input name="servings" type="number" min="1" max="99" value="${esc(r.servings || 4)}"></label>
      <label class="field"><span>Prep (min)</span><input name="prepMin" type="number" min="0" value="${esc(r.prepMin || '')}"></label>
      <label class="field"><span>Cook (min)</span><input name="cookMin" type="number" min="0" value="${esc(r.cookMin || '')}"></label>
    </div>
    <label class="field"><span>Ingredients <em>one per line · start a line with # for a heading</em></span>
      <textarea name="ingredients" rows="10" placeholder="2 cups flour&#10;1 tsp salt&#10;# For the sauce&#10;…">${esc(r.ingredients.join('\n'))}</textarea></label>
    <label class="field"><span>Method <em>one step per line</em></span>
      <textarea name="steps" rows="10">${esc(r.steps.join('\n'))}</textarea></label>
    <label class="field"><span>Tags <em>comma separated, e.g. Dinner, Vegetarian, Quick</em></span><input name="tags" value="${esc(r.tags.join(', '))}" list="tag-list"></label>
    <datalist id="tag-list">${allTags().map(t => `<option value="${esc(t)}">`).join('')}</datalist>
    <label class="field"><span>Notes</span><textarea name="notes" rows="3" placeholder="Your tweaks, swaps, what worked">${esc(r.notes)}</textarea></label>
    <div class="row gap wrap">
      <label class="field grow"><span>Source link</span><input name="sourceUrl" type="url" value="${esc(r.sourceUrl)}"></label>
      <label class="field grow"><span>Source name</span><input name="sourceName" value="${esc(r.sourceName)}"></label>
    </div>
    <div class="row end gap"><a class="btn ghost" href="${existing ? '#/recipe/' + existing.id : '#/recipes'}">Cancel</a><button class="btn primary">Save recipe</button></div>
  </form>`;
  const form = $('#editor');
  let image = r.image || '';
  const prev = $('#photo-prev');
  const showPrev = () => { prev.innerHTML = image ? `<img src="${esc(image)}" alt="">` : '<span>No photo</span>'; };
  form.image.addEventListener('change', () => { image = form.image.value.trim(); showPrev(); });
  $('#photo-clear').addEventListener('click', () => { image = ''; form.image.value = ''; showPrev(); });
  $('#photo-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    image = await shrinkImage(f);
    form.image.value = '';
    showPrev();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form);
    const lines = k => String(fd.get(k) || '').split('\n').map(s => s.trim()).filter(Boolean);
    const data = {
      title: fd.get('title'), description: fd.get('description').trim(), image,
      servings: +fd.get('servings') || 4, prepMin: +fd.get('prepMin') || null, cookMin: +fd.get('cookMin') || null,
      ingredients: lines('ingredients'), steps: lines('steps'), notes: fd.get('notes').trim(),
      tags: String(fd.get('tags')).split(',').map(s => s.trim()).filter(Boolean),
      sourceUrl: fd.get('sourceUrl').trim(), sourceName: fd.get('sourceName').trim(),
    };
    if (existing) {
      const keep = { id: existing.id, createdAt: existing.createdAt, favorite: existing.favorite, cookedCount: existing.cookedCount, lastCooked: existing.lastCooked, totalMin: (data.prepMin || data.cookMin) ? null : existing.totalMin };
      Object.assign(existing, normalizeRecipe({ ...existing, ...data, ...keep }));
      delete ui.servings[existing.id];
      save();
      toast('Saved');
      go('#/recipe/' + existing.id);
    } else {
      const nr = normalizeRecipe(data);
      S.recipes.unshift(nr);
      save();
      toast('Recipe saved');
      go('#/recipe/' + nr.id);
    }
  });
}

function shrinkImage(file, max = 900) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

// ---------------------------------------------------------------- planner
function viewPlan(el) {
  const ws = ui.weekStart;
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const today = dayKey(new Date());
  const thisWeek = dayKey(startOfWeek(new Date())) === dayKey(ws);
  const range = `${days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  const count = days.reduce((n, d) => n + (S.plan[dayKey(d)]?.length || 0), 0);
  el.innerHTML = `
  <header class="topbar">
    <div><p class="eyebrow">${thisWeek ? 'This week' : range}</p><h1>Meal plan</h1></div>
    <button class="btn" data-act="plan-shop" ${count ? '' : 'disabled'}>${ICON.cart}<span>Shop this week</span></button>
  </header>
  <div class="week-nav">
    <button class="icon-btn" data-act="week" data-d="-7" aria-label="Previous week">${ICON.back}</button>
    <span>${range}</span>
    ${thisWeek ? '' : '<button class="btn small ghost" data-act="week" data-d="0">Today</button>'}
    <button class="icon-btn flip" data-act="week" data-d="7" aria-label="Next week">${ICON.back}</button>
  </div>
  <div class="week">
    ${days.map(d => {
      const k = dayKey(d);
      const entries = (S.plan[k] || []).slice().sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
      return `<section class="day-card ${k === today ? 'today' : ''} ${k < today ? 'past' : ''}">
        <header><span class="dname">${d.toLocaleDateString(undefined, { weekday: 'long' })}</span><span class="ddate">${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></header>
        ${entries.map(e => {
          const r = getRecipe(e.recipeId);
          if (!r) return '';
          return `<div class="plan-item" style="--h:${hue(r.title)}">
            <a href="#/recipe/${r.id}" class="plan-link">${thumb(r, 'mini')}<span><small>${esc(e.slot)} · ${e.servings} serv.</small>${esc(r.title)}</span></a>
            <button class="icon-btn small" data-act="unplan" data-day="${k}" data-id="${e.id}" aria-label="Remove">${ICON.close}</button>
          </div>`;
        }).join('')}
        <button class="add-slot" data-act="plan-pick" data-day="${k}">${ICON.plus}Add meal</button>
      </section>`;
    }).join('')}
  </div>`;
}

function openRecipePicker(day) {
  openModal(`
    <h2>${fromKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</h2>
    <div class="row gap"><div class="searchbar grow">${ICON.search}<input id="pk-q" type="search" placeholder="Find a recipe"></div>
    <select id="pk-slot" aria-label="Meal">${SLOTS.map(s => `<option ${s === 'Dinner' ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    <div class="pick-list" id="pk-list"></div>`, {
    wide: true,
    onMount: m => {
      const render = () => {
        const q = $('#pk-q', m).value.toLowerCase();
        const list = S.recipes.filter(r => !q || (r.title + ' ' + r.tags.join(' ')).toLowerCase().includes(q));
        $('#pk-list', m).innerHTML = list.length ? list.map(r => `<button class="pick" data-id="${r.id}" style="--h:${hue(r.title)}">${thumb(r, 'mini')}<span>${esc(r.title)}<small>${[totalTime(r) ? formatMinutes(totalTime(r)) : '', r.servings + ' servings'].filter(Boolean).join(' · ')}</small></span></button>`).join('') : '<p class="hint">No recipes found.</p>';
      };
      render();
      $('#pk-q', m).addEventListener('input', render);
      $('#pk-list', m).addEventListener('click', e => {
        const b = e.target.closest('.pick');
        if (!b) return;
        const r = getRecipe(b.dataset.id);
        (S.plan[day] ||= []).push({ id: uid(), recipeId: r.id, slot: $('#pk-slot', m).value, servings: r.servings });
        save();
        closeModal();
        route();
      });
    },
  });
}

// ---------------------------------------------------------------- shopping list
function itemLabel(it) {
  const q = it.qty != null ? formatQty(it.qty, it.unit) : '';
  return [q, unitLabel(it.unit, it.qty)].filter(Boolean).join(' ');
}

function viewList(el) {
  const groups = {};
  for (const it of S.list) (groups[it.checked ? '✓' : it.cat] ||= []).push(it);
  const left = S.list.filter(i => !i.checked).length;
  el.innerHTML = `
  <header class="topbar">
    <div><p class="eyebrow">${left} item${left === 1 ? '' : 's'} to get</p><h1>Shopping list</h1></div>
    <button class="icon-btn" data-act="list-share" aria-label="Share list" ${S.list.length ? '' : 'disabled'}>${ICON.share}</button>
  </header>
  <form id="list-add" class="list-add">
    <input id="list-input" placeholder="Add an item, e.g. 2 lemons" autocomplete="off">
    <button class="btn primary" aria-label="Add">${ICON.plus}</button>
  </form>
  ${!S.list.length ? `<div class="empty"><h3>Nothing on the list</h3><p>Tap <b>Shop</b> on a recipe, or <b>Shop this week</b> on your meal plan, and ingredients land here sorted by aisle.</p></div>` : ''}
  ${[...CATEGORY_ORDER, '✓'].filter(c => groups[c]).map(c => `
    <section class="aisle ${c === '✓' ? 'got' : ''}">
      <h2>${c === '✓' ? 'In the basket' : esc(c)}</h2>
      <ul>${groups[c].map(it => `
        <li class="${it.checked ? 'done' : ''}">
          <button class="tick" data-act="list-tick" data-id="${it.id}" aria-label="Toggle"><span class="box">${ICON.check}</span>
            <span class="li-text"><span>${itemLabel(it) ? `<b>${esc(itemLabel(it))}</b> ` : ''}${esc(it.name)}</span>
            ${it.from?.length ? `<small>${it.from.map(esc).join(', ')}</small>` : ''}</span></button>
          <button class="icon-btn small" data-act="list-del" data-id="${it.id}" aria-label="Remove">${ICON.close}</button>
        </li>`).join('')}</ul>
    </section>`).join('')}
  ${S.list.length ? `<div class="row gap center foot-actions">
    ${S.list.some(i => i.checked) ? '<button class="btn ghost" data-act="list-clear-done">Clear ticked items</button>' : ''}
    <button class="btn ghost danger-text" data-act="list-clear-all">Clear all</button></div>` : ''}`;
  $('#list-add').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#list-input').value.trim();
    if (!v) return;
    const p = parseIngredient(v);
    const name = p.qty != null ? p.rest : v;
    S.list.push({ id: uid(), key: baseName(name), name, qty: p.qty, unit: p.unit, cat: categorize(baseName(name)), from: [], checked: false });
    save();
    viewList(el);
    $('#list-input').focus();
  });
}

function listAsText() {
  const groups = {};
  for (const it of S.list.filter(i => !i.checked)) (groups[it.cat] ||= []).push(it);
  return CATEGORY_ORDER.filter(c => groups[c]).map(c => `${c}\n${groups[c].map(it => `☐ ${[itemLabel(it), it.name].filter(Boolean).join(' ')}`).join('\n')}`).join('\n\n');
}

// ---------------------------------------------------------------- cook mode
let wakeLock = null, timerTick = null;
const timers = [];

function viewCook(el, id) {
  const r = getRecipe(id);
  if (!r) { go('#/recipes'); return; }
  const steps = r.steps.filter(s => !s.startsWith('# '));
  if (!ui.cook || ui.cook.id !== id) ui.cook = { id, i: 0, showIng: false };
  const c = ui.cook;
  c.i = Math.min(c.i, Math.max(0, steps.length - 1));
  const servings = ui.servings[id] ?? r.servings;
  const factor = servings / (r.servings || 1);
  const step = steps[c.i] || 'No steps written for this recipe yet.';
  const tms = findTimers(step);
  el.innerHTML = `
  <div class="cook">
    <header class="cook-top">
      <a class="icon-btn" href="#/recipe/${r.id}" aria-label="Exit cook mode">${ICON.close}</a>
      <div class="cook-title"><small>Step ${Math.min(c.i + 1, steps.length)} of ${steps.length}</small><span>${esc(r.title)}</span></div>
      <button class="btn small ${c.showIng ? 'primary' : ''}" data-act="cook-ing">Ingredients</button>
    </header>
    <div class="progress"><i style="width:${steps.length ? ((c.i + 1) / steps.length) * 100 : 0}%"></i></div>
    ${c.showIng ? `<div class="cook-ing"><ul>${r.ingredients.map(l => { const s = scaleIngredient(l, factor); return s.header ? `<li class="ing-head">${esc(s.text)}</li>` : `<li>${s.qtyText ? `<b>${esc(s.qtyText)}</b> ` : ''}${esc(s.text)}</li>`; }).join('')}</ul></div>` : ''}
    <main class="cook-step" id="cook-step">
      <p>${highlightIngredients(esc(step), r)}</p>
      ${tms.length ? `<div class="row gap wrap">${tms.map(t => `<button class="btn timer-btn" data-act="timer" data-s="${t.seconds}" data-l="${esc(t.label)}">${ICON.timer}<span>Start ${esc(t.label)} timer</span></button>`).join('')}</div>` : ''}
    </main>
    <div id="timers" class="timers"></div>
    <footer class="cook-nav">
      <button class="btn big ghost" data-act="cook-step" data-d="-1" ${c.i === 0 ? 'disabled' : ''}>Back</button>
      ${c.i >= steps.length - 1
        ? `<button class="btn big primary" data-act="cook-done" data-id="${r.id}">${ICON.check}<span>Done!</span></button>`
        : `<button class="btn big primary" data-act="cook-step" data-d="1">Next step</button>`}
    </footer>
  </div>`;
  renderTimers();
  if ('wakeLock' in navigator && !wakeLock) navigator.wakeLock.request('screen').then(l => { wakeLock = l; }).catch(() => {});
  // swipe between steps
  const area = $('#cook-step');
  let x0 = null;
  area.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  area.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 60) moveStep(dx < 0 ? 1 : -1);
  });
}

function highlightIngredients(html, r) {
  const names = [...new Set(r.ingredients.filter(l => !l.startsWith('#')).map(l => baseName(parseIngredient(l).rest)).filter(n => n && n.length > 2))]
    .sort((a, b) => b.length - a.length).slice(0, 40);
  if (!names.length) return html;
  const re = new RegExp(`\\b(${names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(e?s)?\\b`, 'gi');
  return html.replace(re, '<mark>$&</mark>');
}

function moveStep(d) {
  const r = getRecipe(ui.cook?.id);
  if (!r) return;
  const len = r.steps.filter(s => !s.startsWith('# ')).length;
  ui.cook.i = Math.max(0, Math.min(len - 1, ui.cook.i + d));
  viewCook($('#view'), r.id);
}

function stopCook(stay) {
  if (stay) return;
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}

function startTimer(seconds, label) {
  timers.push({ id: uid(), label, end: Date.now() + seconds * 1000, total: seconds, done: false });
  renderTimers();
  if (!timerTick) timerTick = setInterval(renderTimers, 500);
  // unlock audio on user gesture
  audio();
}

let actx = null;
function audio() { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch { /* no audio */ } return actx; }
function beep() {
  const a = audio();
  if (!a) return;
  [0, 0.35, 0.7].forEach(t => {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, a.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.3, a.currentTime + t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.25);
    o.connect(g).connect(a.destination);
    o.start(a.currentTime + t);
    o.stop(a.currentTime + t + 0.3);
  });
  navigator.vibrate?.([300, 150, 300, 150, 300]);
}

function renderTimers() {
  const now = Date.now();
  for (const t of timers) if (!t.done && t.end <= now) { t.done = true; beep(); toast(`⏰ ${t.label} is up`); }
  const box = $('#timers');
  if (box) {
    box.innerHTML = timers.map(t => {
      const left = Math.max(0, Math.round((t.end - now) / 1000));
      const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
      return `<div class="timer ${t.done ? 'ring' : ''}"><span>${ICON.timer}<b>${t.done ? 'Done' : `${mm}:${ss}`}</b><small>${esc(t.label)}</small></span>
        <button class="icon-btn small" data-act="timer-x" data-id="${t.id}" aria-label="Dismiss timer">${ICON.close}</button></div>`;
    }).join('');
  }
  const badge = $('#timer-badge');
  const running = timers.filter(t => !t.done);
  if (badge) {
    badge.hidden = !timers.length || document.body.dataset.page === 'cook';
    document.body.classList.toggle('has-timer', !badge.hidden);
    if (running.length) {
      const left = Math.max(0, Math.round((Math.min(...running.map(t => t.end)) - now) / 1000));
      badge.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    } else badge.textContent = '⏰ Timer done';
  }
  if (!timers.length && timerTick) { clearInterval(timerTick); timerTick = null; }
}

// ---------------------------------------------------------------- settings
function viewSettings(el) {
  let bytes = 0;
  try { bytes = (localStorage.getItem(KEY) || '').length * 2; } catch { /* */ }
  el.innerHTML = `
  <header class="topbar"><div><p class="eyebrow">Larder</p><h1>Settings</h1></div></header>
  <section class="panel">
    <h2>Backup</h2>
    <p class="hint">Everything lives on this device only (${(bytes / 1024 / 1024).toFixed(2)} MB used). Export a backup now and then, or to move your recipes to another phone or computer.</p>
    <div class="row gap wrap">
      <button class="btn" data-act="export">Export backup</button>
      <label class="btn">Import backup<input type="file" accept="application/json,.json" id="import-file" hidden></label>
    </div>
  </section>
  <section class="panel">
    <h2>Install on your phone</h2>
    <p class="hint"><b>iPhone:</b> open in Safari → Share → <i>Add to Home Screen</i>.<br><b>Android:</b> open in Chrome → ⋮ menu → <i>Install app</i>. Once installed on Android, you can share a recipe link from any app straight into Larder.</p>
    <p class="hint">Bookmarklet: drag this to your bookmarks bar, then click it on any recipe page: <a class="btn small" id="bm" href="#">＋ Save to Larder</a></p>
  </section>
  <section class="panel">
    <h2>Link import</h2>
    <p class="hint">Browsers block apps from reading other websites directly, so Larder fetches recipe pages through a public relay when needed. Only the page address is sent. You can set your own relay below (use <code>{url}</code> where the address goes).</p>
    <label class="field"><span>Custom relay (optional)</span><input id="proxy" placeholder="https://my-relay.example/?url={url}" value="${esc(S.settings.proxy)}"></label>
  </section>
  <section class="panel">
    <h2>Danger zone</h2>
    <button class="btn danger" data-act="wipe">Delete all data</button>
  </section>
  <p class="hint center">Larder · your personal recipe box</p>`;
  const appUrl = location.href.split('#')[0].split('?')[0];
  $('#bm').href = `javascript:(()=>{window.open('${appUrl}?url='+encodeURIComponent(location.href),'_blank')})()`;
  $('#bm').addEventListener('click', e => { e.preventDefault(); toast('Drag this button to your bookmarks bar'); });
  $('#proxy').addEventListener('change', e => { S.settings.proxy = e.target.value.trim(); save(); toast('Saved'); });
  $('#import-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.recipes)) throw new Error();
      const ids = new Set(S.recipes.map(r => r.id));
      const fresh = data.recipes.filter(r => !ids.has(r.id)).map(r => ({ ...normalizeRecipe(r), createdAt: r.createdAt || Date.now() }));
      S.recipes.push(...fresh);
      for (const [k, v] of Object.entries(data.plan || {})) S.plan[k] = [...(S.plan[k] || []), ...v.filter(x => !(S.plan[k] || []).some(y => y.id === x.id))];
      save();
      toast(`Imported ${fresh.length} recipe${fresh.length === 1 ? '' : 's'}`);
    } catch { toast('That file isn’t a Larder backup', 'error'); }
  });
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `larder-backup-${dayKey(new Date())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- actions
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  const r = t.dataset.id ? getRecipe(t.dataset.id) : null;
  const curId = location.hash.split('/')[2];
  switch (act) {
    case 'close-modal': closeModal(); break;
    case 'add': openAddSheet(); break;
    case 'paste-text': openPasteSheet(); break;
    case 'new-blank': closeModal(); ui.draft = null; go('#/new'); break;
    case 'fav': r.favorite = !r.favorite; save(); t.classList.toggle('faved', r.favorite); t.setAttribute('aria-pressed', r.favorite); break;
    case 'serv': {
      const rec = getRecipe(curId);
      ui.servings[curId] = Math.max(1, Math.min(99, (ui.servings[curId] ?? rec.servings) + +t.dataset.d));
      const y = window.scrollY; viewRecipe($('#view'), curId); window.scrollTo(0, y); break;
    }
    case 'serv-reset': { delete ui.servings[curId]; const y = window.scrollY; viewRecipe($('#view'), curId); window.scrollTo(0, y); break; }
    case 'tick': { const set = ui.checked[curId] ||= new Set(); const i = +t.dataset.i; set.has(i) ? set.delete(i) : set.add(i); t.classList.toggle('done'); break; }
    case 'plan-recipe': openPlanSheet(r); break;
    case 'list-recipe': { const n = addToList(r, ui.servings[r.id] ?? r.servings); toast(`Added ${n} item${n === 1 ? '' : 's'} to your list`); break; }
    case 'share-recipe': shareRecipe(r); break;
    case 'cooked': r.cookedCount++; r.lastCooked = Date.now(); save(); toast('Nice! Logged it.'); route(); break;
    case 'delete':
      if (await confirmBox(`Delete “${r.title}”?`)) {
        S.recipes = S.recipes.filter(x => x.id !== r.id);
        for (const k of Object.keys(S.plan)) S.plan[k] = S.plan[k].filter(p => p.recipeId !== r.id);
        save(); toast('Deleted'); go('#/recipes');
      }
      break;
    case 'week': ui.weekStart = +t.dataset.d === 0 ? startOfWeek(new Date()) : addDays(ui.weekStart, +t.dataset.d); route(); break;
    case 'plan-pick': openRecipePicker(t.dataset.day); break;
    case 'unplan': S.plan[t.dataset.day] = (S.plan[t.dataset.day] || []).filter(p => p.id !== t.dataset.id); if (!S.plan[t.dataset.day].length) delete S.plan[t.dataset.day]; save(); route(); break;
    case 'plan-shop': {
      let n = 0;
      for (let i = 0; i < 7; i++) for (const p of S.plan[dayKey(addDays(ui.weekStart, i))] || []) { const rec = getRecipe(p.recipeId); if (rec) n += addToList(rec, p.servings); }
      toast(`Added ${n} items to your list`); go('#/list'); break;
    }
    case 'list-tick': { const it = S.list.find(i => i.id === t.dataset.id); it.checked = !it.checked; save(); viewList($('#view')); break; }
    case 'list-del': S.list = S.list.filter(i => i.id !== t.dataset.id); save(); viewList($('#view')); break;
    case 'list-clear-done': S.list = S.list.filter(i => !i.checked); save(); viewList($('#view')); break;
    case 'list-clear-all': if (await confirmBox('Clear the whole list?', 'Clear')) { S.list = []; save(); viewList($('#view')); } break;
    case 'list-share': { const txt = listAsText(); if (navigator.share) navigator.share({ title: 'Shopping list', text: txt }).catch(() => {}); else copyText(txt); break; }
    case 'cook-step': moveStep(+t.dataset.d); break;
    case 'cook-ing': ui.cook.showIng = !ui.cook.showIng; viewCook($('#view'), ui.cook.id); break;
    case 'cook-done': r.cookedCount++; r.lastCooked = Date.now(); save(); ui.cook = null; toast('Enjoy your meal!'); go('#/recipe/' + r.id); break;
    case 'timer': startTimer(+t.dataset.s, t.dataset.l); break;
    case 'timer-x': timers.splice(timers.findIndex(x => x.id === t.dataset.id), 1); renderTimers(); break;
    case 'export': exportBackup(); break;
    case 'wipe':
      if (await confirmBox('Delete every recipe, plan and list item on this device?', 'Delete everything')) {
        S = defaults(); save(); toast('All data deleted'); go('#/recipes');
      }
      break;
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (document.body.dataset.page === 'cook' && !$('.modal-wrap')) {
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); moveStep(1); }
    if (e.key === 'ArrowLeft') moveStep(-1);
  }
});
$('#timer-badge')?.addEventListener('click', () => { if (ui.cook) go('#/cook/' + ui.cook.id); });

// keep data in sync between tabs
window.addEventListener('storage', e => { if (e.key === KEY) { S = load(); route(); } });

// ---------------------------------------------------------------- boot
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

route();

// Incoming share (Android share sheet / bookmarklet): ?url=… or ?text=…
const params = new URLSearchParams(location.search);
const shared = params.get('url') || (params.get('text') || '').match(/https?:\/\/\S+/)?.[0];
if (shared || params.has('text')) {
  history.replaceState(null, '', location.pathname + location.hash);
  if (shared) openAddSheet(shared);
  else { ui.draft = parseRecipeText(params.get('text')); go('#/new'); }
}
