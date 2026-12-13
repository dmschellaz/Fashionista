import { ITEMS } from './data.js';
import { swatchCss } from './util.js';

export const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let toastTimer;
export function toast(html, ms = 2600) {
  const t = $('#toast');
  t.innerHTML = html;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

export function swatch(id, size = 44) {
  return `<span class="sw" style="width:${size}px;height:${size}px;background:${swatchCss(id)}"></span>`;
}

// Little line icons for each kind of piece
const P = {
  tee: 'M14 8l6-4h8l6 4 6 6-5 5-3-3v20H16V16l-3 3-5-5z',
  blouse: 'M15 9c-6 0-9 5-8 10l6 1 2-3v19h18V17l2 3 6-1c1-5-2-10-8-10l-4-3h-10z',
  skirt: 'M16 10h16l2 6 6 20H8l6-20z',
  tutu: 'M16 12h16M10 30c4 3 6-3 9 0s6-3 9 0 6-3 9 0l-3-12c-4 2-6-2-9 0s-5-2-9 0-5-2-6 0z',
  pants: 'M15 8h18l3 32h-8l-4-22-4 22h-8z',
  gown: 'M18 6h12l-1 10 11 26H8l11-26z',
  party: 'M18 6h12l-1 10 9 16H10l9-16z',
  cape: 'M18 8h12l10 32c-10 3-22 3-32 0z',
  wings: 'M24 18c-4-12-18-14-18-4 0 8 10 10 18 6-8 4-14 14-6 16 6 1 6-8 6-14 0 6 0 15 6 14 8-2 2-12-6-16 8 4 18 2 18-6 0-10-14-8-18 4z',
  bow: 'M24 22l-14-9v18zM24 22l14-9v18z M21 19h6v6h-6z',
  crown: 'M8 34V14l8 8 8-12 8 12 8-8v20z',
  beret: 'M6 26c0-9 8-14 18-14s18 5 18 14c-8 3-28 3-36 0z M24 12v-4',
  sneakers: 'M6 32V22l10-2 6 4 14 2c4 1 6 3 6 6zM6 36h36',
  boots: 'M14 6h12v22l12 4v8H14z',
};
export function pieceIcon(id) {
  return `<svg viewBox="0 0 48 48" class="pi"><path d="${P[id] || P.tee}"/></svg>`;
}

export function bagCounts(bag) {
  const m = new Map();
  for (const id of bag) m.set(id, (m.get(id) || 0) + 1);
  return [...m.entries()].sort((a, b) => ITEMS[a[0]].kind.localeCompare(ITEMS[b[0]].kind) || ITEMS[a[0]].name.localeCompare(ITEMS[b[0]].name));
}

export function openPanel(html, cls = '') {
  const p = $('#panel');
  p.className = 'panel on ' + cls;
  p.innerHTML = html;
  return p;
}
export function closePanel() { $('#panel').className = 'panel'; $('#panel').innerHTML = ''; }
