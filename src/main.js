import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { STORE, WHATSAPP, OWNERS, SIZE_GUIDE } from './config.js';
import { state, refresh, rupee, off, byId, bySlug, inStock, bag, wish, sendBagToStore } from './store.js';
import { play, playAll } from './lotties.js';
import PATHS from './logo-paths.json';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20Z"/></svg>';
const X = '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';
const CATS = { all: 'Everything', shirts: 'Shirts', jackets: 'Jackets', sportswear: 'Sportswear' };
const catName = (c) => CATS[c] || c[0].toUpperCase() + c.slice(1);
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
const priceHtml = (p) => `<p class="price">${rupee(p.price)}${off(p) ? `<s>${rupee(p.was)}</s>` : ''}</p>`;
const sizeBtns = (p, picked) => p.sizes.map((s) => `<button class="sz" data-size="${esc(s.size)}" aria-pressed="${s.size === picked}" ${s.stock ? '' : `disabled aria-label="${esc(s.size)}, sold out"`}>${esc(s.size)}</button>`).join('');

/* ---------- smooth scroll ---------- */
const lenis = calm ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 1, anchors: false });
let gl = null;
lenis?.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);
gsap.ticker.add(() => { const t = performance.now(); lenis?.raf(t); gl?.tick(t); });
const goTo = (hash) => { const el = $(hash); if (!el) return; if (lenis) lenis.scrollTo(el, { duration: 1.4, offset: 84 }); else el.scrollIntoView(); };

/* ---------- dialogs ---------- */
const open = (id) => { const d = $(`#${id}`); if (id === 'bag') drawBag(); if (id === 'saved') drawSaved(); if (id === 'search') { $('#q').value = ''; drawFound(); } if (!d.open) d.showModal(); lenis?.stop(); toastOff(); };
$$('dialog').forEach((d) => {
  d.addEventListener('close', () => { if (!$('dialog[open]')) lenis?.start(); if (d.id === 'product' && location.hash.startsWith('#product=')) history.replaceState(null, '', location.pathname + location.search); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
});
document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  if (o) return open(o.dataset.open);
  if (e.target.closest('[data-close]')) return e.target.closest('dialog').close();
  const a = e.target.closest('a[href^="#"]');
  if (a) {
    e.preventDefault();
    if (a.dataset.cat) { ui.cat = a.dataset.cat; drawShop(); }
    $$('dialog[open]').forEach((d) => d.close());
    lenis?.start(); // the close event comes later, and a stopped scroller ignores goTo
    goTo(a.getAttribute('href'));
    if (a.classList.contains('skip')) $('#cats button').focus();
  }
  const p = e.target.closest('[data-view]');
  if (p) { $$('dialog[open]').forEach((d) => d.id !== 'product' && d.close()); showProduct(p.dataset.view); }
  const w = e.target.closest('[data-wish]');
  if (w) w.setAttribute('aria-pressed', String(wish.toggle(w.dataset.wish)));
});
$$('[data-store]').forEach((a) => { a.href = STORE + a.dataset.store; });

/* ---------- toast ---------- */
let toastT;
const toastOff = () => $('#toast').classList.remove('on');
function toast(msg, good = true) {
  const t = $('#toast');
  $('span', t).textContent = msg;
  $('.tick', t).hidden = !good; $('button', t).hidden = !good;
  if (good) play($('.tick', t), 'done', { loop: false });
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(toastOff, 4200);
}
function addToBag(id, size) {
  const p = byId(id);
  const n = bag.add(id, size);
  toast(n ? `${p.name}, size ${size}, is in your bag` : `That is all the stock we have in size ${size}`, !!n);
  return n;
}

/* ---------- shop ---------- */
const ui = { cat: 'all', sort: 'pick', stock: false };
function drawShop() {
  const cats = ['all', ...new Set(['shirts', 'jackets', 'sportswear', ...state.products.map((p) => p.cat)])];
  $('#cats').innerHTML = cats.map((c) => `<button data-c="${esc(c)}" aria-pressed="${c === ui.cat}">${esc(catName(c))}</button>`).join('');
  let list = state.products.filter((p) => (ui.cat === 'all' || p.cat === ui.cat) && (!ui.stock || inStock(p)));
  const by = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, off: (a, b) => off(b) - off(a), pick: (a, b) => inStock(b) - inStock(a) };
  list = [...list].sort(by[ui.sort]);
  $('#grid').innerHTML = list.map((p) => {
    const have = p.sizes.filter((s) => s.stock);
    return `<article class="card" data-id="${esc(p.id)}">
      ${have.length ? (off(p) ? `<span class="badge">${off(p)}% off</span>` : '') : '<span class="badge gone">Sold out</span>'}
      <button class="ico heart" data-wish="${esc(p.id)}" aria-pressed="${wish.has(p.id)}" aria-label="Save ${esc(p.name)}">${HEART}</button>
      <button class="pic" data-view="${esc(p.id)}" aria-label="View ${esc(p.name)}">${p.images.slice(0, 2).map((s, i) => `<img src="${esc(s)}" alt="" loading="lazy" ${i ? 'aria-hidden="true"' : ''}>`).join('')}</button>
      <h3>${esc(p.name)}</h3><p class="meta">${esc([catName(p.cat), p.color].filter(Boolean).join(', '))}</p>${priceHtml(p)}
      <div class="quick">${have.length ? have.map((s) => `<button class="sz" data-add="${esc(s.size)}" aria-label="Add size ${esc(s.size)} to bag">+ ${esc(s.size)}</button>`).join('') : `<button class="sz" data-view="${esc(p.id)}">See details</button>`}</div>
    </article>`;
  }).join('') || '<div class="none"><div data-lottie="empty"></div><h3>Nothing here right now</h3><p>Try another category or show sold out pieces.</p><button class="btn ink" id="clearF">Show everything</button></div>';
  playAll($('#grid'));
  const live = state.products.filter(inStock).length;
  $('#stockNote').textContent = `${live} of ${state.products.length} pieces in stock${state.live ? ' now' : ''}.`;
  $('#fromPrice').textContent = rupee(Math.min(...state.products.map((p) => p.price)));
  ScrollTrigger.refresh();
}
$('#cats').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { ui.cat = b.dataset.c; drawShop(); $(`#cats [data-c="${CSS.escape(ui.cat)}"]`).focus({ preventScroll: true }); popCards(); } });
$('#sort').addEventListener('change', (e) => { ui.sort = e.target.value; drawShop(); popCards(); });
$('#onlyStock').addEventListener('change', (e) => { ui.stock = e.target.checked; drawShop(); popCards(); });
$('#grid').addEventListener('click', (e) => {
  if (e.target.id === 'clearF') { Object.assign(ui, { cat: 'all', stock: false }); $('#onlyStock').checked = false; drawShop(); }
  const b = e.target.closest('[data-add]'); if (b) addToBag(b.closest('.card').dataset.id, b.dataset.add);
});
const popCards = () => { if (!calm) gsap.from('#grid .card', { rotateY: -35, opacity: 0, x: 40, stagger: 0.07, duration: 0.8, ease: 'expo.out', clearProps: 'all' }); };
if (matchMedia('(hover: hover)').matches && !calm) {
  $('#grid').addEventListener('pointermove', (e) => {
    const c = e.target.closest('.pic'); if (!c) return;
    const b = c.parentElement.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = Math.min(1, (e.clientY - b.top) / c.offsetHeight);
    c.style.cssText = `--ry:${(x - 0.5) * 16}deg;--rx:${(0.5 - y) * 12}deg;--mx:${x * 100}%;--my:${y * 100}%`;
  });
  $('#grid').addEventListener('pointerout', (e) => { const c = e.target.closest('.pic'); if (c && !c.contains(e.relatedTarget)) c.style.cssText = ''; });
}

/* ---------- product window ---------- */
function showProduct(id) {
  const p = byId(id); if (!p) return;
  const have = p.sizes.filter((s) => s.stock);
  let size = have.length === 1 ? have[0].size : null;
  const d = $('#product');
  d.innerHTML = `<div class="pd"><button class="ico x" data-close aria-label="Close">${X}</button>
    <div class="gal"><img class="main" src="${esc(p.images[0] || '')}" alt="${esc(p.name)}">${p.images.length > 1 ? `<div class="thumbs">${p.images.map((s, i) => `<button aria-pressed="${!i}" aria-label="Photo ${i + 1}"><img src="${esc(s)}" alt=""></button>`).join('')}</div>` : ''}</div>
    <div class="info"><h2>${esc(p.name)}</h2>${priceHtml(p)}${off(p) ? `<p>You save ${rupee(p.was - p.price)} (${off(p)}%).</p>` : ''}<p>${esc(p.text)}</p>
      <div><p class="lab"><span>Size</span><a href="#fit">Find your size</a></p><div class="sizes">${sizeBtns(p, size)}</div></div>
      <p class="err" role="alert"></p>
      <div class="act"><button class="btn ink" id="pdAdd" ${have.length ? '' : 'disabled'}>${have.length ? 'Add to bag' : 'Sold out'}</button><button class="ico heart" data-wish="${esc(p.id)}" aria-pressed="${wish.has(p.id)}" aria-label="Save ${esc(p.name)}">${HEART}</button></div>
    </div></div>`;
  d.onclick = (e) => {
    const s = e.target.closest('[data-size]');
    if (s) {
      size = s.dataset.size; press($$('.sz', d), s);
      const left = bag.stock(p.id, size);
      $('.err', d).textContent = left < 10 ? `Only ${left} left in this size.` : '';
    }
    const t = e.target.closest('.thumbs button');
    if (t) { press($$('.thumbs button', d), t); const m = $('.main', d); m.src = $('img', t).src; if (!calm) gsap.fromTo(m, { opacity: 0.2, scale: 1.05 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out' }); }
    if (e.target.id === 'pdAdd') { if (!size) $('.err', d).textContent = 'Choose a size first.'; else if (addToBag(p.id, size)) d.close(); else $('.err', d).textContent = 'You already have all we have in this size.'; }
  };
  $('#product .gal').style.overflow = 'hidden';
  open('product');
  d.scrollTop = 0;
  history.replaceState(null, '', `#product=${encodeURIComponent(p.slug)}`);
}

/* ---------- bag and saved ---------- */
let sync = '';
function drawBag() {
  const L = bag.lines(), d = $('#bag'), y = d.scrollTop;
  const head = `<div class="dh"><h2>Your bag</h2><button class="ico" data-close aria-label="Close bag">${X}</button></div>`;
  if (!L.length) { d.innerHTML = `${head}<div class="vac"><div data-lottie="empty"></div><h3>Your bag is empty</h3><a class="btn ink" href="#shop">Go to the shop</a></div>`; return playAll(d); }
  const total = bag.total(), save = bag.mrp() - total;
  const notes = {
    busy: '<p class="note">Sending your bag to the A7 store.</p>',
    login: `<div class="note">Log in to your A7 account to pay. Your bag stays saved here.<div class="row"><a class="btn ink" href="${STORE}/login" target="_blank" rel="noopener">Log in</a><button class="btn line" data-pay>I have logged in</button></div></div>`,
    error: `<div class="note">We could not reach the store, so nothing was ordered. Try again, or buy on the A7 store.<div class="row"><button class="btn ink" data-pay>Try again</button><a class="btn line" href="${STORE}/shop" target="_blank" rel="noopener">Open store</a></div></div>`,
  };
  d.innerHTML = `${head}<div class="lines">${L.map((l) => `<div class="ln" data-id="${esc(l.id)}" data-size="${esc(l.size)}"><img src="${esc(l.p.images[0])}" alt=""><div><h3>${esc(l.p.name)}</h3><p>Size ${esc(l.size)}</p><div class="qty"><button data-q="-1" aria-label="One less">−</button><span>${l.qty}</span><button data-q="1" aria-label="One more" ${l.qty >= bag.stock(l.id, l.size) ? 'disabled style="opacity:.3"' : ''}>+</button></div></div><div style="text-align:right"><strong>${rupee(l.qty * l.p.price)}</strong><br><button class="rm">Remove</button></div></div>`).join('')}</div>
    <div class="sum">${save > 0 ? `<div class="save"><span>You save</span><span>${rupee(save)}</span></div>` : ''}<div class="t"><span>Total</span><span>${rupee(total)}</span></div>${notes[sync] || '<button class="btn ink" data-pay>Check out</button><p class="fine">Delivery and offers are worked out at checkout.</p>'}${WHATSAPP ? '<button class="btn line" data-wa>Order on WhatsApp</button>' : ''}</div>`;
  d.scrollTop = y;
}
$('#bag').addEventListener('click', async (e) => {
  const ln = e.target.closest('.ln'), q = e.target.closest('[data-q]');
  if (ln && q) { const l = bag.items.find((i) => i.id === ln.dataset.id && i.size === ln.dataset.size); bag.set(l.id, l.size, l.qty + Number(q.dataset.q)); }
  if (e.target.closest('.rm')) bag.set(ln.dataset.id, ln.dataset.size, 0);
  if (e.target.closest('[data-wa]')) open_wa();
  if (e.target.closest('[data-pay]')) {
    sync = 'busy'; drawBag();
    const r = await sendBagToStore();
    sync = r === 'ok' ? '' : r; drawBag();
    if (r === 'ok') location.href = `${STORE}/checkout`;
  }
});
const open_wa = () => window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hello A7 Fashion, I would like to order:\n${bag.lines().map((l) => `${l.qty} x ${l.p.name}, size ${l.size}, ${rupee(l.p.price)}`).join('\n')}\nTotal ${rupee(bag.total())}`)}`, '_blank', 'noopener');
const mini = (p, note) => `<button class="mini" data-view="${esc(p.id)}"><img src="${esc(p.images[0])}" alt=""><span>${esc(p.name)}<small>${note || rupee(p.price)}</small></span></button>`;
function drawSaved() {
  const L = wish.ids.map(byId).filter(Boolean), d = $('#saved');
  d.innerHTML = `<div class="dh"><h2>Saved</h2><button class="ico" data-close aria-label="Close saved items">${X}</button></div>${L.length ? `<div class="lines">${L.map((p) => `<div class="ln"><img src="${esc(p.images[0])}" alt=""><div><h3>${esc(p.name)}</h3><p>${rupee(p.price)}</p><button class="sz" data-view="${esc(p.id)}" style="margin-top:8px">View piece</button></div><button class="ico" data-wish="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${X}</button></div>`).join('')}</div>` : '<div class="vac"><div data-lottie="empty"></div><h3>Nothing saved yet</h3><p>Tap the heart on a piece to keep it here.</p><a class="btn ink" href="#shop">Go to the shop</a></div>'}`;
  playAll(d);
}
function counts() {
  const b = bag.count(), w = wish.ids.filter(byId).length;
  for (const [el, n] of [[$('#bagCount'), b], [$('#wishCount'), w]]) { el.hidden = !n; el.textContent = n; }
}
document.addEventListener('bag', () => { sync = ''; counts(); if ($('#bag').open) drawBag(); if (!calm) gsap.fromTo('#bagCount', { scale: 1.8 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' }); });
document.addEventListener('wish', () => { counts(); if ($('#saved').open) drawSaved(); $$('#grid [data-wish]').forEach((b) => b.setAttribute('aria-pressed', String(wish.has(b.dataset.wish)))); });

/* ---------- search ---------- */
function drawFound() {
  const words = $('#q').value.toLowerCase().split(/\s+/).filter(Boolean);
  const L = state.products.filter((p) => words.every((w) => `${p.name} ${p.cat} ${p.color} ${p.material} ${p.kind}`.toLowerCase().includes(w.replace(/s$/, ''))));
  $('#found').innerHTML = L.map((p) => mini(p, `${rupee(p.price)}${inStock(p) ? '' : ', sold out'}`)).join('') || '<p>No piece matches that. Try "shirt", "jacket" or a colour.</p>';
}
$('#q').addEventListener('input', drawFound);
$('#search form').addEventListener('submit', (e) => { if (e.submitter?.classList.contains('x') && document.activeElement !== $('#q')) return; e.preventDefault(); $('#found .mini')?.click(); });

/* ---------- category ticker ---------- */
{
  const one = ['shirts', 'jackets', 'sportswear'].map((c) => `<a href="#shop" data-cat="${c}">${CATS[c]}</a>`).join('');
  const track = $('.ticker .track');
  track.innerHTML = Array(6).fill(one).join('');
  $$('a', track).slice(3).forEach((a) => { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); });
  if (!calm) {
    let x = 0, w = 0, seen = false;
    const measure = () => { w = track.scrollWidth / 3; };
    new ResizeObserver(measure).observe(track);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(track);
    gsap.ticker.add((t, dt) => { if (!seen || !w) return; x = (x + dt * 0.06 + Math.abs(lenis?.velocity || 0) * 0.5) % w; track.style.transform = `translate3d(${-x}px,0,0)`; });
  }
}

/* ---------- collections ---------- */
$('#collections').innerHTML = [
  ['shirts', 'img/shirt-3.webp', '#16233a', 'Clean lines, buttoned up or rolled back.'],
  ['jackets', 'img/jacket-1.webp', '#0c0c0e', 'One layer that finishes the look.'],
  ['sportswear', 'img/lower-1.webp', '#0b5a40', 'Track lowers in every colour we carry.'],
].map(([c, img, bg, t]) => `<div class="coll" style="--bg:${bg}"><div class="in"><img src="${img}" alt="" loading="lazy"></div><div class="tx"><h2>${CATS[c]}</h2><p>${t}</p><a class="btn white" href="#shop" data-cat="${c}">Shop ${CATS[c].toLowerCase()}</a></div></div>`).join('');

/* ---------- size finder ---------- */
const fit = { k: 'tops', e: 0 };
function drawFit() {
  const g = SIZE_GUIDE[fit.k], r = $('#inches');
  const v = Number(r.value) + fit.e * (fit.k === 'tops' ? 1.6 : 1);
  const [size] = g.sizes.find(([, max]) => v <= max) || g.sizes[g.sizes.length - 1];
  $('#inchLabel').textContent = g.label; $('#inchOut').textContent = `${r.value} in`;
  r.setAttribute('aria-valuetext', `${r.value} inches`);
  const w = $('#fitWord'); w.textContent = size;
  const p = (r.value - g.min) / (g.max - g.min);
  w.style.fontStretch = `${Math.round(62 + p * 63)}%`;
  w.style.setProperty('--fs', `${[0, 66, 50, 40, 31][size.length]}cqw`);
  const L = state.products.filter((x) => x.kind === fit.k && x.sizes.some((s) => s.size === size && s.stock));
  $('#fitSay').textContent = L.length ? `You are a size ${size}. In stock now:` : `You are a size ${size}. Nothing in this size is in stock today.`;
  $('#fitItems').innerHTML = L.map((x) => mini(x)).join('');
}
function fitKind(k) { fit.k = k; const g = SIZE_GUIDE[k], r = $('#inches'); r.min = g.min; r.max = g.max; r.value = g.start; drawFit(); }
$('#inches').addEventListener('input', drawFit);
$('.fit-form').addEventListener('click', (e) => { const b = e.target.closest('[data-k],[data-e]'); if (!b) return; press($$('button', b.parentElement), b); if (b.dataset.k) fitKind(b.dataset.k); else { fit.e = Number(b.dataset.e); drawFit(); } });

/* ---------- outfit builder ---------- */
const look = { top: 0, bottom: 0, size: {} };
const lists = () => ({ top: state.products.filter((p) => p.kind === 'tops'), bottom: state.products.filter((p) => p.kind === 'lowers') });
function drawLook(slot, dir = 0) {
  const all = lists();
  for (const k of slot ? [slot] : ['top', 'bottom']) {
    const p = all[k][look[k] % (all[k].length || 1)], f = $(`[data-slot=${k}] .flip`);
    if (!p) { f.innerHTML = ''; continue; }
    const el = document.createElement('figure'); el.innerHTML = `<img src="${esc(p.images[0])}" alt="${esc(p.name)}">`;
    const old = [...f.children]; f.append(el);
    if (!dir || calm) old.forEach((o) => o.remove());
    else { gsap.to(old, { rotateY: -180 * dir, duration: 0.8, ease: 'power3.inOut', onComplete() { old.forEach((o) => o.remove()); } }); gsap.fromTo(el, { rotateY: 180 * dir }, { rotateY: 0, duration: 0.8, ease: 'power3.inOut' }); }
  }
  const pick = ['top', 'bottom'].map((k) => all[k][look[k] % (all[k].length || 1)]).filter(Boolean);
  pick.forEach((p) => { const h = p.sizes.filter((s) => s.stock); if (h.length === 1) look.size[p.id] = h[0].size; });
  const buy = pick.filter(inStock);
  $('#outfitSum').innerHTML = `${pick.map((p) => `<div data-id="${esc(p.id)}"><h3>${esc(p.name)}</h3>${inStock(p) ? `${priceHtml(p)}<div class="sizes">${sizeBtns(p, look.size[p.id])}</div>` : '<p class="fine">Sold out right now</p>'}</div>`).join('')}
    <p class="tot"><small>${buy.length === 2 ? 'Both pieces' : 'In stock from this look'}</small>${rupee(buy.reduce((a, p) => a + p.price, 0))}</p><p class="err" role="alert" style="min-height:0"></p>
    <button class="btn ink" id="lookAdd" ${buy.length ? '' : 'disabled'}>${buy.length === 2 ? 'Add both to bag' : buy.length ? 'Add to bag' : 'Sold out'}</button>`;
}
$('#outfit').addEventListener('click', (e) => {
  const a = e.target.closest('.arrow');
  if (a) { const k = a.parentElement.dataset.slot, n = lists()[k].length, d = Number(a.dataset.d); if (n > 1) { look[k] = (look[k] + d + n) % n; drawLook(k, d); } }
  const s = e.target.closest('[data-size]');
  if (s) { look.size[s.closest('[data-id]').dataset.id] = s.dataset.size; press($$('.sz', s.parentElement), s); }
  if (e.target.id === 'lookAdd') {
    const all = lists(), buy = ['top', 'bottom'].map((k) => all[k][look[k] % all[k].length]).filter((p) => p && inStock(p));
    if (buy.some((p) => !look.size[p.id])) { $('#outfitSum .err').textContent = 'Choose a size for each piece.'; return; }
    const n = buy.reduce((c, p) => c + bag.add(p.id, look.size[p.id]), 0);
    toast(n ? (n > 1 ? 'Your outfit is in your bag' : 'Added to your bag') : 'You already have all we have in these sizes', !!n);
  }
});

/* ---------- owners' swing tags: a real pendulum you can pull ---------- */
$('#tags').innerHTML = OWNERS.map((o, i) => `<div class="tag" data-i="${i}"><span class="cord"></span><button class="face-wrap" aria-label="${esc(o.name)}, ${esc(o.role)} of A7 Fashion. Turn tag over"><span class="face a">${o.photo ? `<img class="ph" src="${esc(o.photo)}" alt="${esc(o.name)}"><span style="margin:auto"></span>` : `<span class="ini">${esc(o.initials)}</span>`}<strong>${esc(o.name)}</strong><em>${esc(o.role)}, A7 Fashion</em></span><span class="face b"><span class="logo" data-lottie="logo" data-ink="#ffffff"></span><strong>Less ordinary. More you.</strong><em>${esc(o.name)}</em></span></button></div>`).join('');
{
  const tags = $$('.tag').map((el, i) => ({ el, a: i ? 14 : -14, v: 0, y: 0, vy: 0, drag: null }));
  let seen = false;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen && !calm) tags.forEach((t, i) => { t.v = i ? -70 : 70; }); seen = e.isIntersecting; }, { threshold: 0.1 }).observe($('#tags'));
  tags.forEach((t) => {
    if (calm) t.a = 0;
    t.el.addEventListener('pointerdown', (e) => { t.drag = { x: e.clientX, a: t.a, lx: e.clientX, moved: false }; });
    addEventListener('pointermove', (e) => {
      if (!t.drag) return;
      const dx = e.clientX - t.drag.x;
      if (Math.abs(dx) > 6) t.drag.moved = true;
      t.a = Math.max(-48, Math.min(48, t.drag.a - dx * 0.14)); t.v = -(e.clientX - t.drag.lx) * 7; t.vy = (e.clientX - t.drag.lx) * 9; t.drag.lx = e.clientX;
      if (calm) t.a = 0;
    }, { passive: true });
    const end = () => { if (t.drag) { t.block = t.drag.moved; t.drag = null; } };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    t.el.addEventListener('click', () => { if (t.block) { t.block = false; return; } t.el.classList.toggle('back'); if (!calm) t.v += 40; });
  });
  const set = () => tags.forEach((t) => { t.el.style.transform = `rotate(${t.a.toFixed(2)}deg) rotateY(${t.y.toFixed(2)}deg)`; });
  set();
  if (!calm) gsap.ticker.add((time, ms) => {
    if (!seen) return;
    const dt = Math.min(0.033, ms / 1000);
    tags.forEach((t, i) => {
      if (!t.drag) { t.v += (-t.a * 16 - t.v * 0.7 + Math.sin(time * 1.1 + i * 2) * 9) * dt; t.a += t.v * dt; }
      t.vy += (-t.y * 22 - t.vy * 1.5 + Math.cos(time * 0.8 + i * 3) * 60) * dt; t.y = Math.max(-40, Math.min(40, t.y + t.vy * dt));
    });
    set();
  });
}

/* ---------- 3D room controls ---------- */
const ROOM = { shirt: () => bySlug('good-shirts') || state.products.find((p) => p.cat === 'shirts'), jacket: () => state.products.find((p) => p.cat === 'jackets') };
let roomNow = 'shirt', roomGl = null;
function drawRoom() {
  const p = ROOM[roomNow]();
  $('#roomOpen').hidden = !p;
  $('#roomSpec').innerHTML = p ? [['Price', rupee(p.price)], ['Material', p.material], ['Fit', p.fit], ['Design', p.design], ['Colour', p.color]].filter((x) => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('') : '';
}
$('.swatches').innerHTML = [['Orange', '#ff5a1f'], ['Blue', '#5b86ff'], ['Green', '#25b07b'], ['Red', '#e8283d'], ['White', '#f0f1f3']].map(([n, c], i) => `<button style="background:${c}" data-c="${c}" aria-label="${n}" aria-pressed="${!i}"></button>`).join('');
$('#room').addEventListener('click', (e) => {
  const g = e.target.closest('[data-g]'), c = e.target.closest('[data-c]');
  if (g) { press($$('#room .seg button'), g); roomNow = g.dataset.g; roomGl?.show(roomNow); $('#room .still').src = `img/${roomNow}-cut.webp`; drawRoom(); }
  if (c) { press($$('.swatches button'), c); $('#room').style.setProperty('--c', c.dataset.c); roomGl?.nudge(1); }
  if (e.target.id === 'roomOpen') showProduct(ROOM[roomNow]().id);
});
$('#roomGl').addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); roomGl?.nudge(d); } });

/* ---------- the rail: which product does each hanging piece belong to ---------- */
const RAIL = [
  { cut: 'img/shirt-cut.webp', height: 'img/shirt-cut-h.png', find: () => ROOM.shirt() },
  { src: 'img/lower-1.webp', find: () => bySlug('lower') },
  { cut: 'img/jacket-cut.webp', height: 'img/jacket-cut-h.png', find: () => ROOM.jacket() },
  { src: 'img/shirt-1.webp', find: () => ROOM.shirt() },
  { src: 'img/lower-3.webp', find: () => bySlug('lower-red-sportswear') },
  { src: 'img/shirt-3.webp', find: () => ROOM.shirt() },
  { src: 'img/lower-2.webp', find: () => bySlug('lower') },
];
let railNow = RAIL[0];
function drawRail() {
  const p = railNow.find();
  $('#railName').textContent = p ? p.name : 'No longer in the shop';
  $('#railInfo').textContent = p ? `${rupee(p.price)}${inStock(p) ? '' : ', sold out'}` : '';
  $('#railOpen').hidden = !p;
}
$('#railOpen').addEventListener('click', () => { const p = railNow.find(); if (p) showProduct(p.id); });

/* ---------- scroll choreography ---------- */
$('.sweep path').setAttribute('d', PATHS.swoosh);
{
  const p = $('#idea'); const t = p.textContent;
  p.setAttribute('aria-label', t); p.innerHTML = t.split(' ').map((w) => `<i aria-hidden="true">${w}</i>`).join(' ');
}
const heroApi = {}, railApi = {};
ScrollTrigger.create({ trigger: '#home', start: 'top top', end: 'bottom top', onUpdate: (s) => heroApi.s?.scroll(s.progress) });
ScrollTrigger.create({ trigger: '#rail', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { railApi.p = s.progress; railApi.s?.progress(s.progress); $('.rail-bar i').style.transform = `scaleX(${s.progress})`; } });
{
  let last = 0;
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => { const y = s.scroll(), h = $('header'); h.classList.toggle('on-red', y < innerHeight - 70); if (Math.abs(y - last) > 6) { h.classList.toggle('away', y > last && y > innerHeight * 0.8); last = y; } } });
  $('header').addEventListener('focusin', () => $('header').classList.remove('away'));
}
if (!calm) {
  gsap.to('#idea i', { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.idea', start: 'top 60%', end: 'bottom 75%', scrub: 0.4 } });
  gsap.fromTo('.sweep', { '--cut': '100%' }, { '--cut': '0%', ease: 'none', scrollTrigger: { trigger: '.idea', start: 'top 70%', end: 'bottom 80%', scrub: 0.6 } });
  $$('.coll').forEach((c, i, all) => {
    gsap.fromTo($('h2', c), { fontStretch: '62%' }, { fontStretch: '125%', ease: 'none', scrollTrigger: { trigger: c, start: 'top 85%', end: 'top 5%', scrub: 0.5 } });
    if (all[i + 1]) gsap.to($('.in', c), { scale: 1.12, ease: 'none', scrollTrigger: { trigger: all[i + 1], start: 'top bottom', end: 'top top', scrub: true } });
  });
  $$('.big').forEach((h) => gsap.from(h, { fontStretch: '62%', ease: 'expo.out', duration: 1.4, scrollTrigger: { trigger: h, start: 'top 92%' } }));
  gsap.from('.order li', { y: 90, rotateX: -50, transformPerspective: 900, stagger: 0.09, duration: 1.1, ease: 'expo.out', clearProps: 'transform', scrollTrigger: { trigger: '.order ol', start: 'top 88%' } });
  ScrollTrigger.create({ trigger: '#grid', start: 'top 85%', once: true, onEnter: popCards });
}

/* ---------- start ---------- */
function drawAll() { drawShop(); counts(); drawFit(); drawLook(); drawRoom(); drawRail(); if ($('#bag').open) drawBag(); }
$('#year').textContent = new Date().getFullYear();
fitKind('tops'); drawAll(); playAll();

const fromHash = () => { const m = location.hash.match(/^#product=(.+)/); if (m) { const p = bySlug(decodeURIComponent(m[1])); if (p) showProduct(p.id); } };
refresh().then((ok) => { if (ok) { bag.reconcile(); drawAll(); } if (!$('#product').open) fromHash(); });

const intro = play($('#introLogo'), 'logo', { loop: false });
intro.setSpeed(1.6);
const shown = new Promise((r) => setTimeout(r, calm ? 0 : 1700));

(async () => {
  try {
    const [st, h] = await Promise.all([import('./three/stage.js'), import('./three/hero.js')]);
    gl = st;
    heroApi.s = await h.hero($('#heroGl'));
  } catch (err) { console.warn('3D is not available on this device, showing photos instead.', err); }
  await shown;
  document.body.classList.remove('loading');
  setTimeout(() => $('#intro').remove(), 700);
  heroApi.s?.intro();
  if (location.hash.length > 1 && !location.hash.startsWith('#product=')) goTo(location.hash);
  if (!heroApi.s) { document.body.classList.add('no-gl'); return; }
  // The other 3D scenes load just before they are needed.
  const soon = (sel, fn) => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn().catch((err) => console.warn('3D scene skipped', err)); } }, { rootMargin: '1400px' }); io.observe($(sel)); };
  soon('#rail', async () => {
    const { rail } = await import('./three/rail.js');
    railApi.s = await rail($('#railGl'), RAIL, { onPick: (i) => { const p = i.find(); if (p) showProduct(p.id); }, onFocus: (i) => { railNow = i; drawRail(); } });
    railApi.s.progress(railApi.p || 0);
  });
  soon('#room', async () => { const { room } = await import('./three/room.js'); roomGl = await room($('#roomGl')); if (roomNow !== 'shirt') roomGl.show(roomNow); });
})();
