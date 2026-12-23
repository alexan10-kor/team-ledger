// The file window: the Files button grows into the team folder. Open folders, preview, open in a new tab, download.
// It only reads files.js; nothing is uploaded, renamed or deleted. The helpers come from app.js.

import { FILES, pathTo } from './files.js';

/* iPhone and iPad show only the first page of a framed PDF, but draw that page as an image; the whole file opens in a new tab */
const APPLE_TOUCH = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const MS = 320, EASE = 'cubic-bezier(.2,.7,.2,1)';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function fileWindow({ $, $$, esc, ic, ib, T, X, S, day }) {
  let win = null, button = null, path = null, picked = null;
  const one = v => (typeof v === 'object' ? v[S.lang] : v);
  const url = f => '/files/' + one(f.src);
  const size = n => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))}KB` : `${(n / 1e6).toFixed(1)}MB`);
  const facts = f => [f.items ? '' : f.type, f.items ? '' : size(one(f.size)), day(f.day)].filter(Boolean).join(' · ');
  const icon = f => ic(f.items ? 'folder' : f.view === 'image' ? 'image' : 'file');
  const lock = v => $$('.top,.body').forEach(x => { x.inert = v; });

  function head() {
    const last = path.at(-1), up = path.length > 1 || (S.nar && picked);
    $('.fvp', win).innerHTML = (up ? ib('back', T('back'), 'data-up', 'rnd') : '') + (S.nar ? `<b class="nm">${esc(X((picked || last).name))}</b>` : path.map(f => (f === last ? `<b>${esc(X(f.name))}</b>` : `<button data-f="${f.id}">${esc(X(f.name))}</button>${ic('right')}`)).join(''));
  }
  function list() {
    $('.fvl', win).innerHTML = path.at(-1).items.map(f => `<button class="fvr${f === picked ? ' on' : ''}" data-r="${f.id}"${f === picked ? ' aria-current="true"' : ''}>${icon(f)}<span><span class="x">${esc(X(f.name))}</span><small>${esc(facts(f))}</small></span>${f.items ? ic('right') : ''}</button>`).join('');
  }
  function preview() {
    const v = $('.fvv', win), f = picked; win.classList.toggle('see', !!f);
    if (!f) { v.innerHTML = `<p class="fve">${esc(T('noFile'))}</p>`; return; }
    const name = esc(X(f.name)), body = !f.view ? `<p class="fve">${esc(T('noPreview'))}</p>`
      : f.view === 'pdf' && !APPLE_TOUCH ? `<iframe class="fvd" src="${url(f)}#toolbar=0&navpanes=0&view=FitH" title="${name}"></iframe>`
        : `<div class="fvs${f.view === 'image' ? ' im' : ''}"><img src="${url(f)}" alt="${name}"></div>`;
    v.innerHTML = `<header><h3>${name}</h3><div class="bt">${f.view ? `<a class="btn" href="${url(f)}" target="_blank" rel="noopener">${esc(T('openTab'))}</a>` : ''}<a class="btn y" href="${url(f)}" download="${name}">${esc(T('download'))}</a></div></header><div class="fvc">${body}</div>`;
  }
  const paint = () => { head(); list(); preview(); };
  function openFolder(id) { path = pathTo(id); picked = null; paint(); $('section', win).focus({ preventScroll: true }); }
  function pick(f) { picked = f; paint(); $(`[data-r="${f.id}"]`, win)?.focus({ preventScroll: true }); }
  function back() {
    if (S.nar && picked) { const id = picked.id; picked = null; paint(); $(`[data-r="${id}"]`, win).focus({ preventScroll: true }); } else openFolder(path.at(-2).id);
  }

  /* grows from the button and shrinks back into it */
  const small = s => { const a = button.getBoundingClientRect(), b = s.getBoundingClientRect(); return `inset(${a.top - b.top}px ${b.right - a.right}px ${b.bottom - a.bottom}px ${a.left - b.left}px round 12px)`; };
  const full = 'inset(0 0 0 0 round 16px)', dark = 'rgba(29,39,66,.42)', clear = 'rgba(29,39,66,0)';
  /* while the window is open the page's own shortcuts are off; up and down move between files */
  function keys(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return close(); }
    if (e.key.startsWith('Arrow')) {
      e.stopImmediatePropagation(); if (S.nar || !/Up|Down/.test(e.key) || $('.fvc', win)?.contains(document.activeElement)) return;
      const all = path.at(-1).items.filter(f => !f.items), f = all[all.indexOf(picked) + (e.key === 'ArrowDown' ? 1 : -1)];
      if (f) { e.preventDefault(); pick(f); $(`[data-r="${f.id}"]`, win).scrollIntoView({ block: 'nearest' }); }
    } else if (/^[1-4/]$/.test(e.key)) e.stopImmediatePropagation();
  }
  function close() {
    if (!win) return;
    const w = win, s = $('section', w); win = null; removeEventListener('keydown', keys, true); lock(false); w.inert = true; button.focus({ preventScroll: true });
    if (still()) return w.remove();
    w.animate([{ backgroundColor: dark }, { backgroundColor: clear }], { duration: MS, fill: 'forwards' });
    $('.fvi', w).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
    s.animate([{ clipPath: full }, { clipPath: small(s) }], { duration: MS, easing: EASE, fill: 'forwards' }).onfinish = () => w.remove();
  }
  function open(b) {
    if (win) return;
    button = b; win = document.createElement('div'); win.className = 'fv';
    win.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${esc(T('files'))}" tabindex="-1"><div class="fvi"><header class="fvh"><nav class="fvp" aria-label="${esc(T('folderPath'))}"></nav>${ib('x', T('close'), 'data-x', 'rnd')}</header><div class="fvb"><div class="fvl"></div><div class="fvv"></div></div></div></section>`;
    win.onclick = e => {
      if (e.target === win) return close();
      const k = e.target.closest('button'); if (!k) return;
      if ('x' in k.dataset) close(); else if ('up' in k.dataset) back(); else if (k.dataset.f) openFolder(k.dataset.f);
      else if (k.dataset.r) { const f = path.at(-1).items.find(x => x.id === k.dataset.r); if (f.items) openFolder(f.id); else pick(f); }
    };
    $('#app').append(win); lock(true); addEventListener('keydown', keys, true); openFolder(FILES.id);
    if (still()) return;
    const s = $('section', win);
    win.animate([{ backgroundColor: clear }, { backgroundColor: dark }], { duration: MS });
    $('.fvi', win).animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: MS });
    s.animate([{ clipPath: small(s) }, { clipPath: full }], { duration: MS, easing: EASE });
  }
  return { open, refit: () => { if (win) paint(); } };   // refit: the page went between wide and narrow
}
