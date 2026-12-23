// The one-page team dashboard. Top: builds, meeting, needs-a-look, search. Left: first things and four stages
// (issues → tasks → release → analysis). Right: team chat. Home, a narrowed stage and an open stage are the
// same elements, so moving between them does not jump. All grouping and counting is in ledger.js; this file
// draws and sends actions to the Worker.

import * as L from './ledger.js';
import { t as tr, itemText, STR } from './i18n.js';
import { IC } from './icons.js';
import { fileWindow } from './filewindow.js';

/* ── helpers ── */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = k => `<svg class="ic" viewBox="0 0 256 256" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const ib = (k, name, attr = '', c = '') => `<button class="ib ${c}" aria-label="${esc(name)}" title="${esc(name)}" ${attr}>${ic(k)}</button>`;
const pickLang = () => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q in STR) { localStorage.setItem('lang', q); return q; }
  return localStorage.getItem('lang') || ((navigator.language || '').startsWith('ko') ? 'ko' : 'en');
};
const S = { lang: pickLang(), me: localStorage.getItem('me') || 'product', f: null, open: null, lane: null, q: '', chat: true, nar: false, look: false, kind: 'msg', ai: false, ao: null, taskWho: null, replyTo: null, ackFor: null, qf: { r: true }, qo: null, more: {}, U: {}, edit: {} };
let store = null, today = null, product = null, app;
const T = (k, p) => tr(S.lang, k, p);
const X = v => L.txt(v, S.lang);
const p = r => (r ? `<span class="p">${esc(T(r))}</span>` : `<span class="p none">${esc(T('noOwner'))}</span>`);
const pill = (c, tx, k = '') => `<span class="pl ${c}">${k ? ic(k) : ''}${esc(tx)}</span>`;
const ct = (c, n) => `<b class="ct ${c} num">${n}</b>`;
const CI = { issues: 'scales', tasks: 'list', release: 'rocket', analysis: 'chart' };
const KI = { tasks: 'list', issues: 'scales', specs: 'spec', decisions: 'flag' };
const kind = id => L.kindOf(id);
const kic = id => KI[kind(id)] || 'chart';
const rec = id => (id ? L.find(store, id)?.r : null);
const ttl = x => X(x?.title ?? x?.name);

/* dates: short "Mar 4" / "3/4", weekday, days from today */
const D0 = iso => new Date(iso + 'T12:00:00Z');
const fd = iso => (S.lang === 'ko' ? `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}` : D0(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }));
const wd = iso => D0(iso).toLocaleDateString(S.lang === 'ko' ? 'ko-KR' : 'en-US', { weekday: 'short', timeZone: 'UTC' });
const sd = iso => (S.lang === 'ko' ? `${fd(iso)}(${wd(iso)})` : `${wd(iso)} ${fd(iso)}`);
const dday = iso => { const n = L.daysBetween(iso, today); return n === 0 ? T('today') : n > 0 ? T('inDays', { n }) : T('daysLate', { n: -n }); };
const num = (v, u) => `${typeof v === 'number' ? v.toLocaleString(S.lang === 'ko' ? 'ko-KR' : 'en-US', { maximumFractionDigits: 1 }) : v}${u || ''}`;
const label = ([k, q = {}]) => T(k, { ...q, date: q.date ? fd(q.date) : undefined });

const files = fileWindow({ $, $$, esc, ic, ib, T, X, S, day: n => fd(L.addDays(today, n)) });

/* ── network ── */
async function load(path, body) {
  try {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    const j = await r.json();
    if (j.store) { store = j.store; today = j.today; product = j.product || product; }
    return j;
  } catch { toast(T('e_network'), true); return { ok: false }; }
}
async function send(action, okMsg) {
  const j = await load('/api/act', { as: S.me, action });
  if (!j.ok) { if (j.error) toast(T('e_' + j.error), true); }
  else if (okMsg) toast(typeof okMsg === 'function' ? okMsg(j) : okMsg);
  draw();
  return j;
}
function toast(msg, bad) {
  const t = $('.toast'); if (!t) return;
  t.innerHTML = `${ic(bad ? 'x' : 'check')}<span>${esc(msg)}</span>`; t.classList.add('show'); clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), bad ? 6000 : 3000);
}

/* ── menu: items = [{p (role) | icon, tx, on(), sel}] ── */
function menu(btn, items) {
  closeMenu();
  const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => `<button role="menuitem" data-i="${i}">${it.p !== undefined ? p(it.p) : it.icon ? ic(it.icon) : '<i></i>'}${it.p !== undefined ? '' : `<span>${esc(it.tx)}</span>`}${it.sel ? `<small>${ic('check')}</small>` : ''}</button>`).join('');
  m.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; closeMenu(); items[+b.dataset.i].on(); };
  app.append(m);
  const r = btn.getBoundingClientRect(), a = app.getBoundingClientRect();
  let x = Math.min(r.left - a.left, a.width - m.offsetWidth - 8), y = r.bottom - a.top + 4;
  if (y + m.offsetHeight > a.height - 8) y = Math.max(8, r.top - a.top - m.offsetHeight - 4);
  m.style.left = Math.max(8, x) + 'px'; m.style.top = y + 'px'; menu.m = m; menu.b = btn; $('button', m)?.focus({ preventScroll: true });
}
function closeMenu() { menu.m?.remove(); menu.m = null; }
addEventListener('pointerdown', e => { if (menu.m && !menu.m.contains(e.target) && !menu.b?.contains(e.target)) closeMenu(); }, true);

/* ── row text: the title and the one line that matters now ── */
const waitText = w => (w.type === 'issue' ? T('waitIssue', { id: ttl(rec(w.ref)) || w.ref }) : w.type === 'task' ? T('waitTask', { id: ttl(rec(w.ref)) || w.ref }) : X(w.text));
function rowMeta(x) {
  const k = kind(x.id), lane = S.lane || S.me;
  if (k === 'tasks') {
    if (L.waitsOnMe(store, x, S.me)) return lane === S.me ? p(x.owner) : pill('r', T('pYourReply'));
    const b = L.blockers(store, x)[0];
    return `${x.owner !== lane ? p(x.owner) : ''}${x.due && L.openTask(x) ? pill('o', T('pDue', { date: fd(x.due), dday: dday(x.due) })) : ''}${b ? `<small>${esc(b.type === 'role' ? `${T(b.ref)}: ${waitText(b)}` : waitText(b))}</small>` : ''}`;
  }
  if (k === 'issues') return `${L.confirmed(x) ? pill('k', T('pConfirmed'), 'check') : ''}<small>${esc(x.state === 'hold' ? T('pHold') : X(x.conclusion) || T('pUndecided'))}</small>`;
  if (k === 'specs') { const n = store.tasks.filter(t => t.spec === x.id && t.status === 'done').length; return L.specStage(store, x) === 'issues' ? `<small>${x.build ? T('build', { b: L.buildNo(x.build) }) : T('gNoBuild')}</small>` : n ? `<small>${T('tasksDone', { n })}</small>` : ''; }
  if (k === 'metrics') return metricLine(x);
  if (k === 'experiments') return `<small>${x.start ? T('started', { date: fd(x.start) }) : T('notStarted')}</small>`;
  if (k === 'hypotheses') { const nv = x.conditions.filter(c => c.value == null).length; return x.conditions.length ? `<small>${nv ? T('thresholdNotSet') : T('hs_' + x.status)}</small>` : `<small>${T('hs_' + x.status)}</small>`; }
  if (k === 'decisions') return `<small>${T('ds_' + x.status)}</small>`;
  return '';
}
const change = x => { const v = x.values, a = v.at(-1).value, b = v.at(-2)?.value; if (b == null) return ''; const d = +(a - b).toFixed(1); return d === 0 ? T('noChange') : `${d > 0 ? '▲' : '▼'} ${num(Math.abs(d), x.unit === '%' ? '%p' : x.unit)}`; };
const metricLine = x => `<b class="iv num">${num(x.values.at(-1).value, x.unit)}</b><span class="dl num">${change(x)}</span>${spark(x.values)}`;
function spark(vals, big = false) {
  const v = vals.map(x => x.value), W = big ? 280 : 64, H = big ? 64 : 20, lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1;
  const pt = v.map((y, i) => [2 + (i * (W - 4)) / (v.length - 1), H - 2 - ((y - lo) / sp) * (H - 4)]);
  return `<svg class="spk${big ? ' big' : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="M${pt.map(q => q.map(n => n.toFixed(1)).join(',')).join('L')}"/><circle cx="${pt.at(-1)[0].toFixed(1)}" cy="${pt.at(-1)[1].toFixed(1)}" r="${big ? 3 : 2}"/></svg>`;
}

/* ── first things ── */
const COVER = { fMeeting: 'issuesmeet', fToMe: 'taskstome', fLate: 'taskslate', fSoon: 'taskssoon', fNow: 'tasksnow' };
function firstCards(FR) {
  if (!FR.length) return `<p class="nt">${T('nothingNow')}</p>`;
  const side = r => (r.asked ? T('askedOn', { date: sd(r.asked) }) : r.due ? T('dueOn', { date: sd(r.due) }) : r.who ? T(r.who) : '');
  return FR.map((f, n) => `<section class="fk"><h3><i class="num">${n + 1}</i><b>${esc(T(f.key, { ...f.p, who: f.p.who ? T(f.p.who) : '' }))}</b>${f.p.n > 3 && COVER[f.key] ? `<button data-do="item" data-id="${f.first}">${esc(T('seeAll'))}${ic('right')}</button>` : ''}</h3><ul>${f.rows.map(r => `<li><button data-do="${r.answer ? 'answer' : 'item'}" data-id="${r.id}"><span>${esc(X(r.title))}</span><small class="num">${esc(side(r))}</small>${ic('right')}</button></li>`).join('')}</ul></section>`).join('');
}

/* ── the four stages ── */
const groupsOf = k => L.groups(store, k, S.me, k === 'tasks' ? S.lane || S.me : S.me, today);
const laneN = r => store.tasks.filter(t => L.openTask(t) && t.owner === r).length;
function searchGroups(k) {
  const q = S.q.toLowerCase(), words = x => [x.id, X(x.title), X(x.name), X(x.note), X(x.conclusion), X(x.statement), X(x.idea)].join(' ').toLowerCase();
  const all = {
    issues: [...store.issues, ...L.stageSpecs(store, 'issues'), ...store.decisions],
    tasks: [...store.tasks, ...L.stageSpecs(store, 'tasks')],
    release: store.specs.filter(s => ['release', null].includes(L.specStage(store, s))),
    analysis: [...store.metrics, ...store.experiments, ...store.hypotheses],
  }[k].filter(x => words(x).includes(q));
  return all.length ? [{ k: 'q', c: 'g', label: ['results'], L: all, V: all.slice(0, 30) }] : [];
}
function mini(k, FR) {
  const G = groupsOf(k), q = !!S.q;
  const first = G.findIndex(g => !FR.some(f => COVER[f.key] === k + g.k) && !['wait', 'nowho', 'hold'].includes(g.k));
  const M = q ? searchGroups(k) : G.map((g, n) => ({ ...g, V: k === 'analysis' && kind(g.L[0].id) === 'metrics' ? (g.k === 'm-marketing' ? [] : g.L) : n === first ? g.L.slice(0, 3) : [] }));
  const sc = list => list.map(g => `<section class="mg ${g.c}"><button class="mh" data-do="item" data-id="${g.L[0].id}" title="${esc(label(g.label))} ${g.L.length}"><span>${ct(g.c, g.L.length)}</span><em>${esc(label(g.label))}</em></button>${g.V.length ? `<div class="mx"><div>${g.V.map(x => `<button class="mi" data-do="item" data-id="${x.id}"><span>${esc(ttl(x))}</span>${kind(x.id) === 'metrics' ? `<b class="num">${num(x.values.at(-1).value, x.unit)}</b>` : ''}</button>`).join('')}</div></div>` : ''}</section>`).join('');
  const who = r => `<button class="mh" data-do="lane" data-r="${r}" title="${esc(T(r))} ${laneN(r)}"><span class="num">${laneN(r)}</span>${p(r)}</button>`;
  const OUT = ['bare', 'nowho'];
  if (q || k !== 'tasks') return sc(M) + (M.length ? '' : `<p class="nt emptyq">${T(q ? 'noResults' : 'empty')}</p>`);
  return `<section class="mg own">${who(S.me)}<div class="kids">${sc(M.filter(g => !OUT.includes(g.k)))}</div></section>${L.ROLES.filter(r => r !== S.me).map(r => `<section class="mg">${who(r)}</section>`).join('')}${sc(M.filter(g => OUT.includes(g.k)))}`;
}
function list(k) {
  const G = groupsOf(k);
  if (!G.length) return `<p class="nt emptyq">${T('empty')}</p>`;
  return G.map(g => `<h3 class="gh">${ct(g.c, g.L.length)}<span>${esc(label(g.label))}</span></h3>${g.L.map(row).join('')}`).join('');
}
const row = x => { const on = S.open === x.id; return `<article class="rw${on ? ' on' : ''}${x.status && x.status !== 'open' ? ' done' : ''}" data-k="${x.id}"><button class="rt" data-do="open" data-id="${x.id}" ${S.nar ? `aria-expanded="${on}"` : `aria-current="${on}"`}><span class="x">${esc(ttl(x))}</span><span class="m">${rowMeta(x)}</span></button><div class="ex"><div><div class="in">${S.nar && on ? detail(x.id, true) : ''}</div></div></div></article>`; };

/* ── detail: what it is → what to check → act; background and history fold away ── */
const lk = (id, tx, o = {}) => `<button class="lk" data-do="item" data-id="${id}">${o.who !== undefined ? p(o.who) : ic(o.ic || kic(id))}<span>${esc(tx)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.pl || ''}${ic('right')}</button>`;
const ln = (tx, o = {}) => `<div class="lk st">${o.who !== undefined ? p(o.who) : ic(o.ic || 'check')}<span>${esc(tx)}</span>${o.pl || ''}</div>`;
const sec = (t, b, n = '') => (b ? `<section class="sc"><h3>${esc(t)}${n !== '' ? `<span class="num">${n}</span>` : ''}</h3>${b}</section>` : '');
const fold = (id, k, t, b, n) => (b ? `<section class="fo${S.more[id + k] ? ' on' : ''}" data-f="${k}"><button data-do="fold" data-k="${id + k}" aria-expanded="${!!S.more[id + k]}">${esc(t)}${n ? `<span class="num">${n}</span>` : ''}${ic('down')}</button><div class="ex"><div><div class="fb2">${b}</div></div></div></section>` : '');
const recs = id => store.logs.filter(l => l.target === id).map(l => `<blockquote>${linkify(X(l.text))}<cite>${p(l.by)}<span>${fd(l.date)}</span></cite></blockquote>`).join('');
const recBox = id => `<label class="rcn"><i>${ic('plus')}</i><input data-enter="log/add" data-id="${id}" maxlength="500" placeholder="${esc(T('logPh'))}"></label>`;
const btn = (b, n) => (b ? `<button class="btn ${b.c || ''}" data-do="${b.do}" ${Object.entries(b.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}${b.off ? ' disabled' : ''}>${b.ic ? ic(b.ic) : ''}${esc(b.tx)}${b.c === 'go' ? ic('right') : ''}</button>` : '');
const flags = id => L.openItems(L.evaluate(store, today).items, store.acks).filter(i => i.go === id).map(i => ln(itemText(i, S.lang), { ic: 'flag' })).join('');

const DET = {
  tasks(t) {
    const open = L.openTask(t), bl = L.blockers(store, t), mineWait = bl.find(w => w.type === 'role' && w.ref === S.me), sp = rec(t.spec), dn = t.subtasks.filter(s => s.done).length;
    const due = open ? `<label class="pb dpk" aria-label="${esc(T('dueLabel'))}">${t.due ? pill('o', T('pDue', { date: fd(t.due), dday: dday(t.due) }), 'flag') : pill('dash', T('setDue'), 'flag')}<input type="date" data-set="task/due" data-id="${t.id}" value="${t.due || ''}"></label>` : '';
    const conds = t.waits.map((w, i) => { const ok = L.waitResolved(store, w); return w.type === 'role' ? ln(X(w.text), { who: w.ref, pl: ok ? pill('k', T('met'), 'check') : '' }) : lk(w.ref, waitText(w), { ic: ok ? 'check' : kic(w.ref) }); }).join('');
    const steps = t.subtasks.length ? `<ol class="stp">${t.subtasks.map((s, i) => `<li><button role="checkbox" aria-checked="${!!s.done}" data-do="sub" data-id="${t.id}" data-i="${i}"${open ? '' : ' disabled'}><i>${ic('check')}</i><span>${esc(X(s.text))}</span></button></li>`).join('')}</ol>` : '';
    const main = !open ? { do: 'status', data: { id: t.id, st: 'open' }, ic: 'undo', tx: T('reopen') }
      : mineWait ? { do: 'met', data: { id: t.id, i: mineWait.i }, ic: 'reply', tx: T('markMet'), c: 'y' }
      : !t.owner ? { do: 'ownermenu', data: { id: t.id }, ic: 'userx', tx: T('assign'), c: 'y' }
      : !bl.length ? { do: 'status', data: { id: t.id, st: 'done' }, ic: 'check', tx: T('markDone'), c: 'y' } : null;
    const issues = store.issues.filter(i => t.waits.some(w => w.type === 'issue' && w.ref === i.id));
    return {
      pills: `${t.status === 'done' ? pill('k', T('st_done'), 'check') : t.status === 'dropped' ? pill('n', T('st_dropped')) : ''}${due}<button class="pb" data-do="ownermenu" data-id="${t.id}" aria-label="${esc(T('owner'))}">${p(t.owner)}</button>`,
      body: `${sec(T('waitsOn'), conds)}${sec(T('subtasks'), steps, t.subtasks.length ? `${dn}/${t.subtasks.length}` : '')}`,
      main, sub: [open ? { do: 'status', data: { id: t.id, st: 'dropped' }, ic: 'x', tx: T('drop') } : null],
      note: T('humanOnlyHint'),
      folds: fold(t.id, 'rc', T('log'), recs(t.id) + recBox(t.id), store.logs.filter(l => l.target === t.id).length)
        + (sp ? fold(t.id, 'sp', T('spec'), lk(sp.id, ttl(sp), { ic: 'spec' }) + store.tasks.filter(x => x.spec === sp.id && x.id !== t.id).map(x => lk(x.id, ttl(x), { who: x.owner })).join('')) : '')
        + fold(t.id, 'rel', T('linkedIssues'), issues.map(i => lk(i.id, ttl(i))).join(''), issues.length),
    };
  },
  issues(i) {
    const U = (S.U[i.id] ??= { pick: null, own: '', why: '' }), done = L.confirmed(i) && !S.edit[i.id], isP = S.me === L.DECIDER, mine = isP || i.deciders.includes(S.me);
    const seen = new Set(), op = [];
    const addOp = (tx, lab, why, d) => { const k = X(tx); if (!k || seen.has(k)) return; seen.add(k); op.push({ tx: k, lab, why: X(why), d }); };
    [...i.history].reverse().forEach((h, n) => addOp(h.text, n ? 'prevDecision' : h.state === 'confirmed' ? 'pConfirmed' : 'pTentative', h.why, h.date));
    i.options.forEach(o => addOp(o, 'candidate'));
    if (U.pick === null) U.pick = i.history.length ? 0 : -1;
    const ok = U.own.trim() || U.pick >= 0, cur = i.history.at(-1);
    const form = done ? `<div class="res">${esc(X(i.conclusion))}${cur && X(cur.why) ? `<small>${esc(X(cur.why))}</small>` : ''}</div>`
      : mine ? `<div class="opts" role="radiogroup">${op.map((o, n) => `<button class="opt" role="radio" data-do="pick" data-id="${i.id}" data-o="${n}" aria-checked="${!U.own.trim() && U.pick === n}"><i class="rd"></i><span><b>${esc(o.tx)}</b>${o.why ? `<small>${esc(o.why)}</small>` : ''}</span><em class="num">${pill('n', T(o.lab))}${o.d ? `<small>${fd(o.d)}</small>` : ''}</em></button>`).join('')}<label class="opt own${U.own.trim() ? ' on' : ''}"><i class="rd"></i><input data-own="${i.id}" maxlength="140" value="${esc(U.own)}" placeholder="${esc(T(op.length ? 'ownOptionPh' : 'optionPh'))}"></label></div><label class="why"><input data-why="${i.id}" maxlength="500" value="${esc(U.why)}" placeholder="${esc(T('whyPh'))}"></label>`
      : op.map(o => ln(o.tx, { ic: 'scales', pl: pill('n', T(o.lab)) })).join('');
    const gates = store.tasks.filter(t => L.openTask(t) && t.waits.some(w => w.type === 'issue' && w.ref === i.id));
    const d = rec(i.based_on), rel = [...i.specs.map(rec).filter(Boolean).map(s => lk(s.id, ttl(s), { ic: 'spec', pl: pill('n', T('sg_' + s.stage)) }))];
    const held = i.state === 'hold';
    const main = done ? null : !mine || held ? null : isP ? { do: 'conclude', data: { id: i.id, st: 'confirmed' }, tx: T('confirm'), c: 'y', off: !ok } : { do: 'conclude', data: { id: i.id, st: 'tentative' }, tx: T('markTentative'), c: 'y', off: !ok };
    return {
      pills: `${L.confirmed(i) ? pill('k', T('pConfirmed'), 'check') : held ? pill('g', T('pHold')) : ''}${i.deciders.map(p).join('')}`,
      body: `${X(i.note) ? `<p class="org">${linkify(X(i.note))}</p>` : ''}${sec(T(done ? 'decidedText' : op.length ? 'decisionOptions' : 'addOption'), form)}${sec(T('basedOn'), d ? lk(d.id, ttl(d), { ic: 'flag', pl: pill(d.status === 'active' ? 'b' : 'g', T('ds_' + d.status)) }) : '')}${done ? '' : sec(T('startsAfter'), gates.map(t => lk(t.id, ttl(t), { who: t.owner })).join(''))}`,
      main, sub: [done && isP ? { do: 'reopenIssue', data: { id: i.id }, ic: 'pencil', tx: T('editDecision') } : null, !done && isP && mine && !held ? { do: 'conclude', data: { id: i.id, st: 'tentative' }, tx: T('markTentative'), off: !ok } : null, !L.confirmed(i) ? { do: 'hold', data: { id: i.id }, ic: held ? 'undo' : 'clock', tx: T(held ? 'unhold' : 'holdBtn') } : null],
      note: mine || done ? (isP ? '' : T('onlyProduct')) : T('onlyProduct'),
      folds: fold(i.id, 'rel', T('related'), rel.join('') + store.tasks.filter(t => t.waits.some(w => w.ref === i.id)).map(t => lk(t.id, ttl(t), { who: t.owner })).join(''), rel.length)
        + (i.history.length ? fold(i.id, 'lg', T('history'), `<ol class="hs num">${[...i.history].reverse().map(o => `<li>${p(o.by)}<span>${esc(X(o.text))}${X(o.why) ? `<small>${esc(X(o.why))}</small>` : ''}</span><small>${pill('n', T(o.state === 'confirmed' ? 'pConfirmed' : 'pTentative'))} ${fd(o.date)}</small></li>`).join('')}</ol>`, i.history.length) : ''),
    };
  },
  specs(s) {
    const isP = S.me === L.DECIDER, k = L.SPEC_STAGES.indexOf(s.stage), ts = store.tasks.filter(t => t.spec === s.id), iss = store.issues.filter(i => i.specs.includes(s.id)), b = rec(s.build);
    const build = s.build ? pill('o', T('build', { b: L.buildNo(s.build) }), 'phone') : pill('dash', T('gNoBuild'), 'phone');
    return {
      pills: `${isP ? `<button class="pb" data-do="buildmenu" data-id="${s.id}">${build}</button>` : build}${pill('n', T('kind_' + s.kind))}`,
      body: `<ol class="tr">${L.SPEC_STAGES.map((x, j) => `<li class="${j < k ? '' : j === k ? 'on' : j === k + 1 ? 'nx' : ''}"><i></i>${esc(T('sg_' + x))}</li>`).join('')}</ol>${sec(T('linkedTasks'), ts.map(t => lk(t.id, ttl(t), { who: t.owner, pl: t.status !== 'open' ? pill('k', T('st_' + t.status), 'check') : '' })).join(''), ts.length)}${sec(T('issues'), iss.map(i => lk(i.id, ttl(i), { pl: L.confirmed(i) ? pill('k', T('pConfirmed'), 'check') : pill('n', T('pUndecided')) })).join(''), iss.length)}${b ? sec(T('releaseIn'), `<dl class="fx"><div><dt>${T('build', { b: L.buildNo(b.id) })}</dt><dd>${esc(b.version)}${b.beta ? ` · ${T('beta')} ${fd(b.beta)}` : ''}${b.store ? ` · App Store ${fd(b.store)}` : ''}</dd></div></dl>`) : ''}`,
      main: isP ? { do: 'stagemenu', data: { id: s.id }, ic: 'pencil', tx: T('changeStage') } : null, sub: [],
      note: isP ? T('humanOnlyHint') : T('onlyProductStage'),
      folds: fold(s.id, 'rc', T('log'), recs(s.id) + recBox(s.id), store.logs.filter(l => l.target === s.id).length),
    };
  },
  metrics(x) {
    const v = x.values;
    return {
      pills: pill('n', T(x.group === 'core' ? 'gCore' : 'gMarketing')),
      body: `<div class="res num">${num(v.at(-1).value, x.unit)}<small>${esc(change(x))} · ${T('vsPrev')}</small></div>${sec(T('last8'), `${spark(v, true)}<div class="spx"><small>${fd(v[0].week)}</small><small>${fd(v.at(-1).week)}</small></div>`)}${sec(T('definition'), `<p class="org">${esc(X(x.def))}</p>`)}${sec(T('values'), `<dl class="vals num">${[...v].reverse().map(w => `<span>${fd(w.week)}</span><b>${num(w.value, x.unit)}</b>`).join('')}</dl>`)}`,
      main: null, sub: [], folds: '',
    };
  },
  experiments(x) {
    const m = rec(x.metric), voters = c => Object.entries(x.guesses).filter(([, g]) => g === c).map(([r]) => p(r)).join('');
    return {
      pills: x.start ? pill('b', T('started', { date: fd(x.start) })) : pill('g', T('notStarted')),
      body: `<p class="org">${esc(X(x.idea))}</p>${sec(T('compare'), `<p class="org">${esc(X(x.compare))}</p>`)}${sec(T('yourGuess'), `<div class="cmp" role="radiogroup">${x.choices.map(c => `<button role="radio" aria-checked="${x.guesses[S.me] === c}" data-do="guess" data-id="${x.id}" data-c="${c}"><i class="rd"></i><span>${esc(T('ch_' + c))}</span><em>${voters(c)}</em></button>`).join('')}</div>`)}${sec(T('metric'), m ? lk(m.id, ttl(m), { ic: 'chart' }) : '')}`,
      main: null, sub: [], folds: '',
    };
  },
  hypotheses(x) {
    return {
      pills: pill(x.status === 'testing' ? 'b' : 'g', T('hs_' + x.status)),
      body: `<p class="org">${esc(X(x.statement))}</p>${sec(T('rejectIf'), x.conditions.map(c => `<div class="cn"><label><span>${esc(X(c.mean))}<small>${esc(ttl(rec(c.metric)) || c.metric)}</small></span><span class="vl${c.value == null ? ' emp' : ''}">${c.op} ${c.value == null ? pill('dash', T('thresholdNotSet')) : `<b class="num">${num(c.value)}</b>`}</span></label></div>`).join(''))}`,
      main: null, sub: [], folds: '',
    };
  },
  decisions(d) {
    const rp = rec(d.replaces), by = rec(d.superseded_by), iss = store.issues.filter(i => i.based_on === d.id);
    return {
      pills: `${pill(d.status === 'active' ? 'b' : 'g', T('ds_' + d.status))}${p(d.by)}<small>${fd(d.date)}</small>`,
      body: `${by ? sec(T('replacedBy', { id: '' }).replace(/\s+$/, ''), lk(by.id, ttl(by), { ic: 'flag' })) : ''}${rp ? sec(T('replaces'), lk(rp.id, ttl(rp), { ic: 'flag' })) : ''}${sec(T('issues'), iss.map(i => lk(i.id, ttl(i))).join(''), iss.length)}`,
      main: null, sub: [], folds: '',
    };
  },
};
function detail(id, inline = false) {
  const x = rec(id); if (!x) return '';
  const d = DET[kind(id)](x), fl = flags(id);
  const bt = d.main || d.sub.some(Boolean) ? `<div class="bt">${btn(d.main)}${d.sub.map(btn).join('')}</div>` : '';
  return `<div class="dw"><div class="ps"><span class="idp">${id}</span>${d.pills}</div><h2>${esc(ttl(x))}</h2>${fl ? sec(T('needsLook'), fl) : ''}${d.body}${bt}${d.note && bt ? `<p class="nt">${esc(d.note)}</p>` : ''}<div class="fos">${d.folds}</div></div>`;
}

/* ── needs a look (recheck): a dialog in the style of the meeting close-out ── */
function lookDialog() {
  const { fixes, items } = L.evaluate(store, today), open = L.openItems(items, store.acks), acked = items.filter(i => !open.includes(i));
  const batches = [...new Set(store.undo.map(u => u.batch))].reverse();
  const cellOf = i => (i.key.startsWith('auto_') ? (i.cell === 'costly' ? 'cellCostly' : 'cellHuman') : 'cellJudgment');
  const why = w => T(w === 'release tag exists' ? 'why_release' : 'why_alltasks');
  return `<div class="cls" data-do="lookbg"><section role="dialog" aria-modal="true" aria-label="${esc(T('needsLook'))}" tabindex="-1">
    <header><h2>${esc(T('needsLook'))}</h2>${ib('x', T('close'), 'data-do="look"', 'rnd')}</header>
    <div class="cb">
      <p class="nt">${esc(T('needsLookSub'))}</p>
      <table class="mx2"><tr><th></th><th>${T('cheap')}</th><th>${T('costly')}</th></tr><tr><th>${T('oneAnswer')}</th><td>${T('m11')}</td><td>${T('m12')}</td></tr><tr><th>${T('judgment')}</th><td>${T('m21')}</td><td>${T('m22')}</td></tr></table>
      <section class="sc"><h3>${esc(T('autoTitle'))}<span class="num">${fixes.length}</span></h3><p class="nt">${esc(T('autoSub'))}</p>
        ${fixes.map(f => `<div class="cr"><div class="cbody"><span><code>${f.collection}/${f.id}.${f.field}</code> ← <code>${esc(f.value)}</code></span><small>${esc(why(f.why))}</small></div></div>`).join('')}
        ${fixes.length ? `<div class="bt"><button class="btn y" data-do="apply">${ic('check')}${esc(T('applyN', { n: fixes.length }))}</button></div>` : `<p class="nt">${esc(T('noFixes'))}</p>`}
        ${batches.length ? `<h3 class="uh">${esc(T('undoLog'))}</h3>${batches.map(b => { const R = store.undo.filter(u => u.batch === b), done = R.every(u => u.undone || u.skipped); return `<div class="cr"><div class="cbody">${R.map(u => `<span><code>${u.collection}/${u.id}.${u.field}</code> <code>${esc(JSON.stringify(u.before))}</code> → <code>${esc(JSON.stringify(u.after))}</code></span>${u.undone ? `<small>${T('undone')}</small>` : u.skipped ? `<small>${T('skipped')}</small>` : ''}`).join('')}</div><small class="num">${b}</small>${done ? '' : `<span class="cg2"><button class="cf" data-do="undo" data-b="${b}">${ic('undo')}${T('undo')}</button></span>`}</div>`; }).join('')}` : ''}
      </section>
      <section class="sc"><h3>${esc(T('personTitle'))}<span class="num">${open.length}</span></h3><p class="nt">${esc(T('personSub'))}</p>
        ${open.length ? open.map(i => `<div class="cr"><div class="cbody">${i.go ? `<button data-do="item" data-id="${i.go}">${esc(itemText(i, S.lang))}</button>` : `<span>${esc(itemText(i, S.lang))}</span>`}<small>${esc(T(cellOf(i)))}</small></div><span class="cg2">${S.ackFor === i.key ? `<input data-reason maxlength="200" placeholder="${esc(T('reasonPh'))}"><button class="cf no" data-do="ack" data-k="${esc(i.key)}">${T('save')}</button><button class="cf" data-do="ackfor" data-k="">${T('cancel')}</button>` : `<button class="cf" data-do="ackfor" data-k="${esc(i.key)}">${T('leave')}</button>`}</span></div>`).join('') : `<p class="nt">${esc(T('allClear'))}</p>`}
      </section>
      ${acked.length ? `<section class="sc"><h3>${esc(T('acked'))}<span class="num">${acked.length}</span></h3><p class="nt">${esc(T('ackedNote'))}</p>${acked.map(i => `<div class="cr"><div class="cbody"><span>${esc(itemText(i, S.lang))}</span><small>${esc(T(store.acks[i.key].by))} · ${esc(store.acks[i.key].reason)}</small></div><span class="cg2"><button class="cf" data-do="unack" data-k="${esc(i.key)}">${T('restore')}</button></span></div>`).join('')}</section>` : ''}
    </div>
    <footer><p class="nt fn">${esc(T('rulesFrom'))}</p><button class="btn" data-do="look">${T('close')}</button></footer>
  </section></div>`;
}

/* ── team chat ── */
const MENTION = new RegExp(`@(${Object.values(STR).flatMap(s => L.ROLES.map(r => s[r])).join('|')}|${L.ROLES.join('|')})`, 'i');
const mentionOf = tx => { const m = tx.match(MENTION); if (!m) return null; const w = m[1].toLowerCase(); return L.ROLES.find(r => r === w || Object.values(STR).some(s => s[r].toLowerCase() === w)) || null; };
const LINK = /https?:\/\/[\x21\x23-\x3b\x3d\x3f-\x7e]+|\b[TISDXHM]-\d{2,4}\b/g;   // printable ASCII only, so a Korean particle after an address stays text
function linkify(s) {
  s = String(s ?? ''); let o = '', n = 0;
  for (const m of s.matchAll(LINK)) {
    let u = m[0], a;
    if (u[0] === 'h') { u = u.replace(/[.,;:!?'\]]+$/, ''); if (u.endsWith(')') && !u.includes('(')) u = u.replace(/[).,]+$/, ''); a = `<a class="url" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`; }
    else if (rec(u)) a = `<button class="rid" data-do="item" data-id="${u}" title="${esc(ttl(rec(u)))}">${u}</button>`;
    else continue;
    o += esc(s.slice(n, m.index)) + a; n = m.index + u.length;
  }
  return o + esc(s.slice(n));
}
function talkUpd() {
  const e = $('.talk'), qs = L.questions(store), qm = qs.filter(q => q.to === S.me), qw = qs.filter(q => q.who === S.me);
  const qrow = (q, mine) => `<div class="qi${S.qo === q.id ? ' on' : ''}"><button data-do="qo" data-id="${q.id}" aria-expanded="${S.qo === q.id}">${p(mine ? q.to : q.who)}<span>${esc(X(q.title))}</span><small class="num">${fd(q.at.slice(0, 10))}</small></button><div class="ex"><div><div class="qx"><p>${linkify(X(q.text))}</p>${mine ? '' : `<button class="btn y" data-do="answer" data-id="${q.id}">${T('aAnswer')}</button>`}</div></div></div></div>`;
  const grp = (k, c, t, L2, mine) => (L2.length ? `<section class="qg${S.qf[k] ? ' on' : ''}"><h3><button class="qt" data-do="qf" data-k="${k}" aria-expanded="${!!S.qf[k]}">${ct(c, L2.length)}<span>${esc(T(t))}</span>${ic('down')}</button></h3><div class="ex"><div>${L2.map(q => qrow(q, mine)).join('')}</div></div></section>` : '');
  const qe = $('.qs', e), qh = grp('r', 'r', 'qForYou', qm) + grp('s', 'g', 'qYouAsked', qw, true);
  if (qe.sig !== qh) { qe.sig = qh; qe.innerHTML = qh; qe.style.setProperty('--n', qe.children.length || 1); }
  const box = $('.msgs', e), shown = store.messages.filter(m => !!m.ai === S.ai), sig = JSON.stringify([S.me, S.lang, S.ai, S.ai && S.ao, store.messages.length, store.messages.map(m => m.answered_by)]);
  if (box.sig !== sig) {
    const stay = S.ai && box.sig ? box.scrollTop : null; box.sig = sig; let d = '', w = '';
    $$('.talk .tabs button').forEach(b => b.setAttribute('aria-selected', !!b.dataset.ai === S.ai));
    box.innerHTML = shown.map(m => {
      const nd = m.at.slice(0, 10); let o = '';
      if (nd !== d) { o = `<div class="day num">${sd(nd)}</div>`; d = nd; w = ''; }
      if (S.ai) { const on = S.ao === m.id; return o + `<div class="qi one${on ? ' on' : ''}" id="m-${m.id}"><button data-do="aipost" data-id="${m.id}" aria-expanded="${on}">${p(m.who)}<span>${esc(X(m.text).split('\n')[0])}</span><small class="num">${m.at.slice(11, 16)}</small></button><div class="ex"><div><div class="qx"><p>${linkify(X(m.text))}</p></div></div></div></div>`; }
      const same = w === m.who; w = m.who;
      const q = m.reply_to && store.messages.find(x => x.id === m.reply_to);
      return o + `<div class="m${same ? ' same' : ''}${m.who === S.me ? ' mine' : ''}" id="m-${m.id}">${same ? '' : `<div class="mw">${p(m.who)}<small class="num">${m.at.slice(11, 16)}</small></div>`}<div class="mb">${q ? `<button class="ref" data-do="msg" data-id="${q.id}">${ic('reply')}<span>${esc(X(q.title))}</span></button>` : ''}${m.to ? `<span class="ref">${ic('q')}<span>${esc(T('askHint', { who: T(m.to) }))}${m.answered_by ? ` · ${esc(T('answered'))}` : ''}</span></span>` : ''}<span class="b">${linkify(X(m.text))}</span></div></div>`;
    }).join('') || `<p class="nt">${T('empty')}</p>`;
    requestAnimationFrame(() => { box.scrollTop = stay ?? 1e6; });
  }
  $('.rail', e).innerHTML = `${ic('chat')}${qm.length ? `<span>${ct('r', qm.length)}<em>${T('received')}</em></span>` : ''}${qw.length ? `<span>${ct('g', qw.length)}<em>${T('sentShort')}</em></span>` : ''}`;
  const m = store.messages.filter(x => !x.ai).at(-1);
  $('.last', e).innerHTML = `<span>${m ? `${p(m.who)}<span class="b">${esc(X(m.text))}</span>` : `<b>${T('teamChat')}</b><span></span>`}${qm.length ? `<span class="lq">${ct('r', qm.length)}${T('received')}</span>` : ''}</span>`;
  e.classList.toggle('open', S.chat);
  paintHint();
}
function paintHint() {
  const a = $('.comp textarea'), tx = a.value.trim(), to = S.kind === 'msg' && !S.replyTo ? mentionOf(tx) : null, q = S.replyTo && store.messages.find(x => x.id === S.replyTo);
  const tag = (i, s, d) => `<span class="tag">${ic(i)}<span>${esc(s)}</span>${ib('x', T('cancel'), `data-do="${d}"`, 'rnd')}</span>`;
  let o = '';
  if (q) o += tag('reply', X(q.title), 'unreply');
  if (S.kind !== 'msg') o += tag(S.kind === 'task' ? 'list' : 'scales', T(S.kind === 'task' ? 'taskTag' : 'issueTag'), 'unkind');
  if (to) o += pill('o', T('askHint', { who: T(to) }), 'q');
  if (S.kind === 'task') o += `<button class="pb" data-do="whocycle">${p(S.taskWho || S.me)}</button>`;
  if (S.kind === 'issue') { const mt = L.meeting(store, today); if (mt) o += pill('o', T('gMeet', { date: fd(mt.date) }), 'cal'); }
  const h = $('.hint'); if (h.sig !== o) { h.sig = o; h.innerHTML = o; }
  a.placeholder = q ? T('answerPh') : T({ msg: 'msgPh', task: 'taskPh', issue: 'issuePh' }[S.kind]);
  $('.send').classList.toggle('can', !!tx);
}
async function sendChat() {
  const a = $('.comp textarea'), text = a.value.trim(); if (!text) return a.focus();
  const k = S.kind;
  const action = k === 'task' ? { type: 'task/add', title: text, owner: S.taskWho || S.me } : k === 'issue' ? { type: 'issue/add', title: text } : { type: 'msg/post', text, to: S.replyTo ? null : mentionOf(text), reply_to: S.replyTo };
  a.value = ''; S.ai = false;
  const r = await send(action, j => (k !== 'msg' && j.id ? T('added', { id: j.id }) : T('sent')));
  if (r.ok) { S.replyTo = null; S.kind = 'msg'; S.taskWho = null; } else a.value = text;
  draw(); a.focus();
}

/* ── frame: built once, then updated in place so widths and folds animate ── */
function mount() {
  app.innerHTML = `<div class="demo"><span data-banner></span><b data-product></b></div>
  <header class="top"><div class="now"><span><small data-t="storeBuild"></small><b data-as></b></span><span><small data-t="nextBuild"></small><b data-nx></b></span><button class="mt2" data-do="go" data-stage="issues"><small data-t="meetingTop"></small><b class="num" data-mt></b></button><button class="mt2 lk2" data-do="look"><small data-t="needsLook"></small><b data-lk></b></button></div>
    <div class="fnd"><button class="fvo" data-do="files" aria-haspopup="dialog">${ic('folder')}<span data-t="files"></span></button><label class="find">${ic('search')}<input type="search" data-search></label></div>
    <div class="tools"><div class="seg" data-roles></div><div class="seg" data-langs></div><button class="btn" data-do="reset">${ic('undo')}<span data-t="reset"></span></button></div></header>
  <div class="body"><main class="mn"><section class="fi"><div><div class="fc"></div></div></section><div class="ga">${L.STAGES.map(k => `<section class="col" data-c="${k}"><button class="hd" data-do="go" data-stage="${k}" aria-expanded="false"><span>${ic(CI[k])}</span><b></b><em class="num"></em></button><div class="bd"><div class="mini"></div><div class="full"><div class="ls">${k === 'tasks' ? '<div class="tabs" role="tablist"></div>' : k === 'issues' ? `<div class="na"><label class="rcn"><i>${ic('plus')}</i><input data-enter="issue/add" maxlength="140"></label></div>` : ''}<div class="li"></div></div><div class="dp"><div class="db"><div class="dc"></div></div></div></div></div></section>`).join('')}</div></main>
  <aside class="talk"><div class="pn"><div class="th"><h2>${ic('chat')}<span data-t="teamChat"></span></h2>${ib('right', '', 'data-do="chat"', 'rnd')}</div><div class="qs"></div><div class="tabs" role="tablist"><button role="tab" data-do="chattab" data-t="tabChat"></button><button role="tab" data-do="chattab" data-ai="1" data-t="tabAI"></button></div><div class="msgs" tabindex="-1"></div><button class="last" data-do="chat"></button><div class="cbox"><div class="hint"></div><div class="comp">${ib('plus', '', 'data-do="addmenu"', 'rnd')}<textarea rows="1" maxlength="500"></textarea><button class="send" data-do="send">${ic('send')}</button></div></div></div><button class="rail" data-do="chat"></button></aside></div>
  <div class="toast" role="status"></div><div class="layer"></div>`;
  const a = $('.comp textarea');
  a.oninput = () => { a.style.height = 'auto'; a.style.height = Math.min(a.scrollHeight, 120) + 'px'; paintHint(); };
  a.onkeydown = k => { if (k.isComposing || k.keyCode === 229) return; if (k.key === 'Enter' && !k.shiftKey) { k.preventDefault(); sendChat(); } else if (k.key === 'Escape') { S.replyTo = null; S.kind = 'msg'; paintHint(); } };
}

function draw() {
  if (!store) return;
  if (!$('.top')) mount();
  document.documentElement.lang = S.lang; document.title = T('title');
  const q = !!S.q, on = !q && S.f;
  app.classList.toggle('nar', S.nar); app.classList.toggle('fold', !S.chat); app.classList.toggle('searching', q);
  $$('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); });
  $('[data-banner]').textContent = T('banner'); $('[data-product]').textContent = X(product);
  const cur = store.builds.filter(b => b.store).at(-1), nx = store.builds.find(b => b.state === 'next'), m = L.meeting(store, today);
  $('[data-as]').textContent = cur ? T('build', { b: L.buildNo(cur.id) }) : T('none');
  $('[data-nx]').textContent = nx ? T('build', { b: L.buildNo(nx.id) }) : T('notSet');
  $('[data-mt]').textContent = !m ? T('notSet') : m.now ? T('inProgress') : `${sd(m.date)} ${m.time}`;
  $('.mt2:not(.lk2)').classList.toggle('on', !!m?.now);
  const ev = L.evaluate(store, today), nLook = L.openItems(ev.items, store.acks).length + ev.fixes.length;
  $('[data-lk]').innerHTML = ct(nLook ? 'r' : '', nLook); $('.lk2').classList.toggle('has', nLook > 0);
  const fi = $('[data-search]'); $('.fvo').setAttribute('aria-label', T('files')); fi.placeholder = T('searchPh'); fi.setAttribute('aria-label', T('searchPh')); if (document.activeElement !== fi) fi.value = S.q;
  $('[data-roles]').innerHTML = L.ROLES.map(r => `<button data-do="me" data-r="${r}" aria-pressed="${r === S.me}" title="${esc(T('viewingAs'))}">${esc(T(r))}</button>`).join('');
  $('[data-langs]').innerHTML = Object.keys(STR).map(l => `<button data-do="lang" data-l="${l}" aria-pressed="${l === S.lang}" title="${STR[l].langName}" lang="${l}">${l.toUpperCase()}</button>`).join('');
  $('[data-do="reset"]').title = T('reset'); $('.th .ib').setAttribute('aria-label', T('hideChat')); $('[data-do="addmenu"]').setAttribute('aria-label', T('addTask'));

  const FR = L.firsts(store, S.me, today), mn = $('.mn');
  mn.classList.toggle('athome', !S.f && !q); $('.fi').inert = !!S.f || q;
  const fc = $('.fc'), fs = firstCards(FR); if (fc.sig !== fs) { fc.sig = fs; fc.innerHTML = fs; }
  for (const k of L.STAGES) {
    const c = $(`[data-c="${k}"]`), isOn = on === k;
    c.classList.toggle('on', isOn); $('.hd', c).setAttribute('aria-expanded', isOn); $('.hd b', c).textContent = T(k); $('.hd em', c).textContent = L.count(store, k);
    $('.full', c).inert = !isOn; $('.mini', c).inert = isOn;
    const mi = $('.mini', c), html = mini(k, FR); if (mi.sig !== html) { mi.sig = html; mi.innerHTML = html; }
    if (k === 'issues') { const na = $('[data-enter="issue/add"]', c); na.placeholder = m ? T('addIssueMeet', { date: fd(m.date) }) : T('addIssuePh'); }
    if (!isOn) continue;
    if (k === 'tasks') $('.tabs', c).innerHTML = L.ROLES.map(r => `<button role="tab" data-do="lane" data-r="${r}" aria-selected="${(S.lane || S.me) === r}">${esc(T(r))}<span class="num">${laneN(r)}</span></button>`).join('');
    $('.li', c).innerHTML = list(k);
    const dc = $('.dc', c); if (!S.nar) { dc.innerHTML = S.open ? detail(S.open) : ''; }
    const r = $('.rw.on', c); if (r && S.seek) { S.seek = 0; r.scrollIntoView({ block: 'nearest' }); }
  }
  talkUpd();
  $('.layer').innerHTML = S.look ? lookDialog() : '';
  lay();
  const u = new URL(location); u.searchParams.delete('lang'); u.hash = S.open || S.f || ''; history.replaceState(null, '', u);
}

/* widths: narrowed stages shrink as much as chat grows, so an open stage keeps its width when chat opens */
function lay() {
  const B = $('.body'); if (S.nar) { B.style.cssText = ''; return; }
  const Rm = parseFloat(getComputedStyle(document.documentElement).fontSize), W = app.clientWidth - 4 * Rm, g = 0.5 * Rm, tg = 3 * Rm, s = tg + (18.5 * Rm) / 3;
  const ch = S.chat ? 21.5 * Rm : tg, M = W - ch, hm = (M - 3 * g) / 4, ho = (W - 21.5 * Rm - 3 * g) / 4, f = W - tg - 3 * s - 3 * g, on = S.f && !S.q, sl = S.chat ? tg : s;
  B.style.setProperty('--fw', f + 'px'); B.style.setProperty('--hw', ho + 'px'); B.style.setProperty('--mw', M + 'px'); B.style.setProperty('--cw', ch + 'px');
  B.style.setProperty('--cols', L.STAGES.map(k => (!on ? hm : S.f === k ? f : sl) + 'px').join(' '));
  $('.mn').classList.toggle('tight', !!on && S.chat); $('.fi').style.setProperty('--fiw', W - 21.5 * Rm + 'px');
}

/* ── moving around ── */
function home() { S.f = null; S.open = null; S.q = ''; }
function go(stage, id) {
  S.q = ''; S.f = stage; S.seek = 1;
  S.open = id ?? (stage && !S.nar ? groupsOf(stage)[0]?.L[0]?.id ?? null : null);
  if (stage && !S.nar && innerWidth < 1280) S.chat = false;
  draw();
}
function openItem(id) {
  const x = rec(id); if (!x) return;
  const k = kind(id);
  let st = { issues: 'issues', tasks: 'tasks', experiments: 'analysis', hypotheses: 'analysis', metrics: 'analysis', decisions: 'issues' }[k];
  if (k === 'specs') st = L.specStage(store, x) || 'release';
  if (k === 'tasks' && x.owner && L.openTask(x)) S.lane = x.owner;
  S.look = false; go(st, id);
}

/* ── events ── */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  const d = b.dataset, x = d.id;
  switch (d.do) {
    case 'go': return S.f === d.stage && !S.q ? (home(), draw()) : go(d.stage);
    case 'item': return openItem(x);
    case 'open': S.open = S.nar && S.open === x ? null : x; return draw();
    case 'lane': S.lane = d.r; return go('tasks', null);
    case 'me': S.me = d.r; S.lane = null; S.replyTo = null; S.U = {}; S.edit = {}; localStorage.setItem('me', S.me); return draw();
    case 'lang': S.lang = d.l; localStorage.setItem('lang', d.l); return draw();
    case 'files': return files.open(b);
    case 'look': S.look = !S.look; S.ackFor = null; return draw();
    case 'lookbg': if (e.target === b) { S.look = false; draw(); } return;
    case 'chat': S.chat = !S.chat; return draw();
    case 'fold': { const sct = b.parentNode, v = !S.more[d.k]; S.more[d.k] = v; sct.classList.toggle('on', v); b.setAttribute('aria-expanded', v); return; }
    case 'chattab': S.ai = !!d.ai; return talkUpd();
    case 'aipost': S.ao = S.ao === x ? null : x; return talkUpd();
    case 'qf': S.qf[d.k] = !S.qf[d.k]; $('.qs').sig = null; return talkUpd();
    case 'qo': S.qo = S.qo === x ? null : x; $('.qs').sig = null; return talkUpd();
    case 'answer': S.chat = true; S.ai = false; S.replyTo = x; S.kind = 'msg'; draw(); $('.comp textarea').focus(); document.getElementById('m-' + x)?.scrollIntoView({ block: 'center' }); return;
    case 'msg': S.chat = true; S.ai = false; draw(); document.getElementById('m-' + x)?.scrollIntoView({ block: 'center' }); return;
    case 'unreply': S.replyTo = null; return paintHint();
    case 'unkind': S.kind = 'msg'; S.taskWho = null; return paintHint();
    case 'whocycle': S.taskWho = L.ROLES[(L.ROLES.indexOf(S.taskWho || S.me) + 1) % 3]; return paintHint();
    case 'addmenu': return menu(b, [{ icon: 'list', tx: T('addTask'), on: () => { S.kind = 'task'; S.replyTo = null; paintHint(); $('.comp textarea').focus(); } }, { icon: 'scales', tx: T('addIssue'), on: () => { S.kind = 'issue'; S.replyTo = null; paintHint(); $('.comp textarea').focus(); } }]);
    case 'send': return sendChat();
    case 'reset': if (!confirm(T('resetConfirm'))) return; await load('/api/reset', {}); home(); S.lane = S.replyTo = null; S.U = {}; S.edit = {}; toast(T('resetDone')); return draw();
    case 'pick': { const u = S.U[x]; u.pick = +d.o; u.own = ''; return draw(); }
    case 'conclude': {
      const i = rec(x), u = S.U[x], ops = $$(`[data-do="pick"][data-id="${x}"]`).map(o => $('b', o).textContent);
      const text = u.own.trim() || ops[u.pick] || X(i.conclusion);
      const r = await send({ type: 'issue/conclude', id: x, text, why: u.why, state: d.st }, T('saved'));
      if (r.ok) { delete S.U[x]; delete S.edit[x]; draw(); }
      return;
    }
    case 'reopenIssue': S.edit[x] = 1; return draw();
    case 'hold': return send({ type: 'issue/hold', id: x }, T('saved'));
    case 'status': return send({ type: 'task/status', id: x, status: d.st }, T('saved'));
    case 'met': return send({ type: 'task/met', id: x, i: +d.i }, T('saved'));
    case 'sub': { const t = rec(x); return send({ type: 'task/subtask', id: x, i: +d.i, done: !t.subtasks[+d.i].done }); }
    case 'guess': return send({ type: 'exp/guess', id: x, choice: d.c }, T('saved'));
    case 'ownermenu': { const t = rec(x); return menu(b, [...L.ROLES, null].map(r => ({ p: r, sel: t.owner === r, on: () => send({ type: 'task/owner', id: x, owner: r }, T('saved')) }))); }
    case 'buildmenu': { const s = rec(x); return menu(b, [...store.builds.map(bd => ({ icon: 'phone', tx: `${T('build', { b: L.buildNo(bd.id) })} · ${bd.version}`, sel: s.build === bd.id, on: () => send({ type: 'spec/build', id: x, build: bd.id }, T('saved')) })), { icon: 'x', tx: T('gNoBuild'), sel: !s.build, on: () => send({ type: 'spec/build', id: x, build: null }, T('saved')) }]); }
    case 'stagemenu': { const s = rec(x); return menu(b, L.SPEC_STAGES.map(st => ({ icon: 'spec', tx: T('sg_' + st), sel: s.stage === st, on: () => send({ type: 'spec/stage', id: x, stage: st }, T('saved')) }))); }
    case 'apply': return send({ type: 'recheck/apply' }, j => T('appliedN', { n: j.n }));
    case 'undo': return send({ type: 'recheck/undo', batch: d.b }, j => T('undoneN', j));
    case 'ackfor': S.ackFor = d.k || null; draw(); $('[data-reason]')?.focus(); return;
    case 'ack': { const r = await send({ type: 'recheck/ack', key: d.k, reason: $('[data-reason]')?.value }, T('saved')); if (r.ok) { S.ackFor = null; draw(); } return; }
    case 'unack': return send({ type: 'recheck/unack', key: d.k });
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('[data-set="task/due"]')) return send({ type: 'task/due', id: el.dataset.id, due: el.value || null }, T('saved'));
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches('[data-search]')) { S.q = el.value.trim(); if (S.q) { S.f = null; S.open = null; } return draw(); }
  if (el.matches('[data-own]')) {
    const u = S.U[el.dataset.own]; u.own = el.value; const has = !!u.own.trim();
    el.closest('.own').classList.toggle('on', has);
    $$(`[data-do="pick"][data-id="${el.dataset.own}"]`).forEach(o => o.setAttribute('aria-checked', !has && u.pick === +o.dataset.o));
    $$(`[data-do="conclude"][data-id="${el.dataset.own}"]`).forEach(x => { x.disabled = !(has || u.pick >= 0); });
    return;
  }
  if (el.matches('[data-why]')) { S.U[el.dataset.why].why = el.value; }
});
document.addEventListener('keydown', async e => {
  const el = e.target;
  if (el.matches?.('[data-enter]') && e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    const v = el.value.trim(); if (!v) return;
    const type = el.dataset.enter, r = await send(type === 'log/add' ? { type, target: el.dataset.id, text: v } : { type, title: v }, j => (j.id ? T('added', { id: j.id }) : T('saved')));
    if (r.ok && r.id) openItem(r.id); else if (r.ok) $(`[data-enter="${type}"]`)?.focus();
    return;
  }
  if (/INPUT|TEXTAREA|SELECT/.test(el.tagName)) { if (e.key === 'Escape' && el.matches('[data-search]')) { el.value = ''; S.q = ''; el.blur(); draw(); } return; }
  if (e.key === 'Escape') { if (menu.m) return closeMenu(); if (S.look) { S.look = false; return draw(); } home(); return draw(); }
  if (e.key === '/') { e.preventDefault(); $('[data-search]').focus(); return; }
  if (/^[1-4]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) return go(L.STAGES[e.key - 1]);
  if (S.f && !S.nar && /^Arrow(Up|Down)$/.test(e.key)) {
    const flat = groupsOf(S.f).flatMap(g => g.L), n = flat.findIndex(x => x.id === S.open) + (e.key === 'ArrowDown' ? 1 : -1);
    if (flat[n]) { e.preventDefault(); S.open = flat[n].id; S.seek = 1; draw(); }
  }
});
addEventListener('hashchange', () => { const h = decodeURIComponent(location.hash.slice(1)); if (rec(h)) openItem(h); else if (L.STAGES.includes(h)) go(h); });

(async () => {
  app = $('#app');
  S.nar = app.clientWidth < 980; S.chat = !S.nar;
  const h = decodeURIComponent(location.hash.slice(1)), j = await load('/api/state');
  if (!j.ok) { app.innerHTML = `<div class="gone"><b>${T('e_network')}</b></div>`; return; }
  draw();
  if (rec(h)) openItem(h); else if (L.STAGES.includes(h)) go(h);
  let pw = app.clientWidth;
  new ResizeObserver(() => {
    if (app.clientWidth === pw) return; pw = app.clientWidth;
    const n = app.clientWidth < 980; app.classList.add('nofx');
    if (n !== S.nar) { S.nar = n; S.chat = !n; draw(); files.refit(); } else lay();
    requestAnimationFrame(() => app.classList.remove('nofx'));
  }).observe(app);
})();
