import { API } from './config.js';

const C = 'https://res.cloudinary.com/eg3lyerj/image/upload/';

// Local copies of photos that are already in the catalogue, so the page opens fast.
const LOCAL = {
  ifkuig2vxy7vuq0xt8od: 'shirt-1',
  pcvt02q1vjlj8qef2oki: 'shirt-2',
  qudbavekupononxjk531: 'shirt-2',
  za6i1iidyv5og13m0gyc: 'shirt-3',
  rkaitut3p11pmkpavquw: 'lower-1',
  cbyyrpqmkeqjhlhtex2k: 'lower-2',
  kiadpf6rhyayl1a2nc6i: 'lower-3',
  hrdz9zwsknrs6fgzi1nd: 'lower-3',
  bszu4camat4q6gehvcmv: 'jacket-1',
  mmvz05m8cvecqh07kazw: 'jacket-2',
};

const sizes = (o) => Object.entries(o).map(([size, stock]) => ({ size, stock }));

// Copy of the live catalogue from 26 Dec 2026. Used only if the server cannot be reached.
const SNAPSHOT = [
  { _id: '6b27c177b843dea0690dfb03', name: 'Good Shirts', slug: 'good-shirts', category: { slug: 'shirts' }, color: 'Black', price: 499, originalPrice: 1999, material: 'Cotton', design: 'Minimal', fabric: 'Cotton Blend', fit: 'Regular Fit', media: ['ifkuig2vxy7vuq0xt8od', 'pcvt02q1vjlj8qef2oki', 'za6i1iidyv5og13m0gyc'], sizes: sizes({ XS: 0, S: 0, M: 9, L: 0, XL: 0, XXL: 0, XXXL: 0 }) },
  { _id: '6b2115736847cc5730b95547', name: 'Lower', slug: 'lower', category: { slug: 'sportswear' }, color: 'All', price: 399, originalPrice: 999, material: 'Cotton', design: 'Printed', fabric: 'Cotton Blend', fit: 'Regular Fit', media: ['rkaitut3p11pmkpavquw', 'cbyyrpqmkeqjhlhtex2k', 'kiadpf6rhyayl1a2nc6i'], sizes: sizes({ 28: 0, 30: 40, 32: 0, 34: 0, 36: 0, 38: 0 }) },
  { _id: '6b2112064583e96dbdffbf2e', name: 'Premium Jacket', slug: 'premium-jacket-black-sportswear', category: { slug: 'sportswear' }, color: 'Black', price: 1999, originalPrice: 3999, material: 'Polyester', design: 'Minimal', fabric: '', fit: '', media: ['bszu4camat4q6gehvcmv', 'mmvz05m8cvecqh07kazw'], sizes: sizes({ 28: 0, 30: 0, 32: 0, 34: 0, 36: 0, 38: 0 }) },
  { _id: '6b2f8412f20f7da7cb5f8603', name: 'Lower', slug: 'lower-red-sportswear', category: { slug: 'sportswear' }, color: 'Red', price: 399, originalPrice: 799, material: 'Cotton', design: 'Minimal', fabric: 'Cotton Blend', fit: 'Regular', media: ['hrdz9zwsknrs6fgzi1nd'], sizes: sizes({ 28: 0, 30: 0, 32: 0, 34: 20, 36: 0, 38: 0 }) },
];

const image = (m) => {
  const id = typeof m === 'string' ? m : (m.publicId || '').split('/').pop();
  if (LOCAL[id]) return `img/${LOCAL[id]}.webp`;
  return String(m.url || '').replace(C, `${C}f_auto,q_auto,w_900/`);
};

// Spelling slips in the live catalogue are corrected for display only.
const clean = (s = '') => (/lather/i.test(s) ? '' : s.replace(/polyster/i, 'Polyester').trim());

function shape(p) {
  const isJacket = /jacket/i.test(p.name);
  const cat = isJacket ? 'jackets' : p.category?.slug || 'other';
  const color = p.color === 'All' ? 'All colours' : p.color || '';
  const name = p.name === 'Lower' && p.color && p.color !== 'All' ? `${p.color} Lower` : p.name;
  const material = clean(p.material);
  const fit = clean(p.fit);
  const design = clean(p.design);
  const images = [...new Set((p.media || []).map(image))].filter(Boolean);
  if (p.slug === 'premium-jacket-black-sportswear') images.reverse();
  return {
    id: p._id, slug: p.slug, name, cat, color, material, fit, design, images,
    kind: cat === 'sportswear' ? 'lowers' : 'tops',
    price: Number(p.price) || 0,
    was: Number(p.originalPrice) || 0,
    sizes: (p.sizes || []).map((s) => ({ size: String(s.size), stock: Number(s.stock) || 0 })),
    text: [material && `${material}${design ? `, ${design.toLowerCase()} design` : ''}.`, fit && `${fit.replace(/ fit/i, '')} fit.`].filter(Boolean).join(' '),
  };
}

export const state = { products: SNAPSHOT.map(shape), live: false };

export async function refresh() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(`${API}/products/get-all-product?page=1&limit=100`, { signal: ctl.signal });
    const j = await r.json();
    const list = (j.products || []).filter((p) => p.isActive !== false);
    if (!list.length) return false;
    state.products = list.map(shape);
    state.live = true;
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

export const rupee = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const off = (p) => (p.was > p.price ? Math.round((1 - p.price / p.was) * 100) : 0);
export const byId = (id) => state.products.find((p) => p.id === id);
export const bySlug = (s) => state.products.find((p) => p.slug === s);
export const inStock = (p) => p.sizes.some((s) => s.stock > 0);

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export const bag = {
  items: read('a7-bag'),
  save() { write('a7-bag', this.items); document.dispatchEvent(new Event('bag')); },
  // Lines whose product still exists, joined with its details.
  lines() {
    return this.items.map((i) => ({ ...i, p: byId(i.id) })).filter((i) => i.p);
  },
  stock(id, size) { return byId(id)?.sizes.find((s) => s.size === size)?.stock || 0; },
  // Returns how many were really added, because stock can run out.
  add(id, size, qty = 1) {
    const max = this.stock(id, size);
    const line = this.items.find((i) => i.id === id && i.size === size);
    const had = line?.qty || 0;
    const next = Math.min(max, had + qty);
    if (next <= had) return 0;
    if (line) line.qty = next; else this.items.push({ id, size, qty: next });
    this.save();
    return next - had;
  },
  set(id, size, qty) {
    const line = this.items.find((i) => i.id === id && i.size === size);
    if (!line) return;
    line.qty = Math.min(this.stock(id, size), qty);
    if (line.qty < 1) this.items = this.items.filter((i) => i !== line);
    this.save();
  },
  // After a stock update, trim anything that can no longer be bought.
  reconcile() {
    const before = JSON.stringify(this.items);
    this.items = this.items.map((i) => ({ ...i, qty: Math.min(i.qty, this.stock(i.id, i.size)) })).filter((i) => i.qty > 0);
    if (JSON.stringify(this.items) !== before) this.save();
  },
  count() { return this.lines().reduce((a, i) => a + i.qty, 0); },
  total() { return this.lines().reduce((a, i) => a + i.qty * i.p.price, 0); },
  mrp() { return this.lines().reduce((a, i) => a + i.qty * Math.max(i.p.was, i.p.price), 0); },
};

export const wish = {
  ids: read('a7-wish'),
  has(id) { return this.ids.includes(id); },
  toggle(id) {
    this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
    write('a7-wish', this.ids);
    document.dispatchEvent(new Event('wish'));
    return this.has(id);
  },
};

// Hands the bag to the live store's own account and checkout.
// Returns 'ok', 'login' or 'error'.
export async function sendBagToStore() {
  const call = (path, method = 'GET', body) => fetch(`${API}${path}`, {
    method, credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body && JSON.stringify(body),
  });
  try {
    const r = await call('/cart/get-cart');
    if (r.status === 401) return 'login';
    if (!r.ok) return 'error';
    const remote = (await r.json()).data?.items || [];
    for (const l of bag.lines()) {
      const body = { productId: l.id, size: l.size, quantity: l.qty };
      const there = remote.find((x) => x.productId === l.id && String(x.size) === l.size);
      const res = await call(there ? '/cart/update-cart' : '/cart/add-to-cart', there ? 'PATCH' : 'POST', body);
      if (res.status === 401) return 'login';
      if (!res.ok) return 'error';
    }
    return 'ok';
  } catch {
    return 'error';
  }
}
