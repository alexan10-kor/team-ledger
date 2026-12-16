// Pure functions shared by the page (app.js), the Worker (src/worker.js) and the parity test (test/parity.mjs).
// Nothing here touches the DOM, the network or storage, and no function changes its input except act().
//
// The store holds collections of records with an `id`, the same shape tools/recheck.py reads.
// Seed text fields are {en, ko}; text people type in the demo is a plain string. txt() reads either.

export const ROLES = ['product', 'engineering', 'design'];
export const STAGES = ['issues', 'tasks', 'release', 'analysis'];
export const DECIDER = 'product';            // confirms issues, sets a spec's stage and release
export const TASK_STATES = ['open', 'done', 'dropped'];
export const SPEC_STAGES = ['draft', 'in progress', 'ready to ship', 'beta', 'shipped'];

const DAY = 864e5;
export const txt = (v, lang = 'en') => (v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.en ?? '');
export const addDays = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / DAY);
export const todayUTC = (now = new Date()) => now.toISOString().slice(0, 10);
const byId = (rows, id) => (rows || []).find(r => r.id === id) || null;
export const find = (store, id) => {
  for (const c of ['tasks', 'issues', 'specs', 'metrics', 'experiments', 'hypotheses', 'decisions', 'builds']) {
    const r = byId(store[c], id);
    if (r) return { kind: c, r };
  }
  return null;
};

/* ── Recheck: the same rules as examples/rules.py, evaluated the way tools/recheck.py evaluates them ──
   auto_*   one right answer, cheap to undo: may only fill a blank field, and every change is logged.
   notify_* needs judgment or is costly to undo: listed for a person, computed fresh on every view. */
export const HUMAN_ONLY = [['tasks', 'status'], ['specs', 'build'], ['specs', 'stage']];
const humanOnly = (c, f) => HUMAN_ONLY.some(([a, b]) => a === c && b === f);

const RULES = {
  * auto_build_commit(s) {
    const tags = new Set(s.tags || []);
    for (const b of s.builds) if (tags.has(`${b.id}-submitted`))
      yield { collection: 'builds', id: b.id, field: 'commit', value: `tag:${b.id}-submitted`, why: 'release tag exists' };
  },
  * auto_ready_specs(s) {
    for (const sp of s.specs) {
      const ts = s.tasks.filter(t => t.spec === sp.id);
      if (ts.length && ts.every(t => t.status === 'done') && sp.stage !== 'shipped')
        yield { collection: 'specs', id: sp.id, field: 'stage', value: 'ready to ship', why: 'all tasks done' };
    }
  },
  * notify_conclusion_on_replaced_decision(s) {
    for (const i of s.issues) {
      const d = byId(s.decisions, i.based_on);
      if (d && d.status === 'superseded') yield { key: i.id, value: d.superseded_by, msg: ['replaced', { id: i.id, conclusion: i.conclusion, d: d.id, by: d.superseded_by }], go: i.id };
    }
  },
  * notify_overdue(s, today) {
    for (const t of s.tasks) if (t.status !== 'done' && (t.due ?? '9999') < today)
      yield { key: t.id, value: t.due, msg: ['overdue', { id: t.id, title: t.title, due: t.due }], go: t.id };
  },
  * notify_shipped_with_open_tasks(s) {
    const shipped = new Set(s.specs.filter(x => x.stage === 'shipped').map(x => x.id));
    for (const t of s.tasks) if (shipped.has(t.spec) && t.status !== 'done')
      yield { key: t.id, value: t.status, msg: ['shippedOpen', { id: t.id, title: t.title, status: t.status, spec: t.spec }], go: t.id };
  },
};

const blank = v => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** (fixes, items), like recheck.evaluate. Rules run in name order, as Python's sorted(dir(rules)). */
export function evaluate(store, today) {
  const fixes = [], items = [];
  for (const name of Object.keys(RULES).sort()) {
    if (name.startsWith('auto_')) for (const fix of RULES[name](store, today)) {
      const target = byId(store[fix.collection], fix.id), where = `${fix.collection}/${fix.id}.${fix.field}`, key = `${name}:${where}`;
      if (humanOnly(fix.collection, fix.field)) items.push({ key, value: fix.value, msg: ['humanOnly', { where, value: fix.value, why: fix.why }], go: fix.id, cell: 'judgment' });
      else if (!target) items.push({ key, value: null, msg: ['missing', { where }] });
      else if (!blank(target[fix.field])) {
        if (!same(target[fix.field], fix.value)) items.push({ key, value: [target[fix.field], fix.value], msg: ['conflict', { where, now: target[fix.field], value: fix.value, why: fix.why }], go: fix.id, cell: 'costly' });
      } else fixes.push({ ...fix, rule: name });
    } else for (const it of RULES[name](store, today)) items.push({ ...it, key: `${name}:${it.key}` });
  }
  return { fixes, items };
}

/** A short stable hash of a value, so an acknowledgement expires when the value changes (recheck.fingerprint). */
export function fingerprint(v) {
  const s = JSON.stringify(v ?? null);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16);
}
export const openItems = (items, acks = {}) => items.filter(i => acks[i.key]?.value !== fingerprint(i.value));

/** The record in the shape examples/rules.py reads: text as English strings, no demo-only fields. */
export function toRulesStore(store, lang = 'en') {
  const omit = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  return {
    tags: [...store.tags],
    decisions: store.decisions.map(d => omit({ id: d.id, title: txt(d.title, lang), status: d.status, superseded_by: d.superseded_by })),
    issues: store.issues.map(i => omit({ id: i.id, title: txt(i.title, lang), conclusion: txt(i.conclusion, lang), based_on: i.based_on })),
    builds: store.builds.map(b => ({ id: b.id, commit: b.commit, state: b.state })),
    specs: store.specs.map(s => omit({ id: s.id, title: txt(s.title, lang), stage: s.stage, build: s.build })),
    tasks: store.tasks.map(t => omit({ id: t.id, title: txt(t.title, lang), spec: t.spec ?? null, status: t.status, due: t.due })).map(t => ({ ...t, spec: t.spec ?? null })),
  };
}

/* ── The one-page view: which stage each item shows in, and the groups of each stage ── */
export const confirmed = i => i.state === 'confirmed';
export const openTask = t => t.status === 'open';
export function waitResolved(store, w) {
  if (w.type === 'issue') return confirmed(byId(store.issues, w.ref) || {});
  if (w.type === 'task') return byId(store.tasks, w.ref)?.status === 'done';
  return !!w.met;
}
export const blockers = (store, t) => (t.waits || []).map((w, i) => ({ ...w, i })).filter(w => !waitResolved(store, w));
export const waiting = (store, t) => blockers(store, t).length > 0;
export const waitsOnMe = (store, t, me) => blockers(store, t).some(w => w.type === 'role' && w.ref === me);
const specTasks = (store, s) => store.tasks.filter(t => t.spec === s.id);
const specIssues = (store, s) => store.issues.filter(i => (i.specs || []).includes(s.id) && !confirmed(i));

/** Where a spec shows. First matching row wins; null means only search finds it. */
export function specStage(store, s) {
  if (s.stage === 'shipped') return null;
  if (specTasks(store, s).some(openTask)) return 'tasks';
  if (s.stage === 'draft' && specIssues(store, s).length) return 'issues';
  if (['beta', 'ready to ship'].includes(s.stage) || specTasks(store, s).some(t => t.status === 'done')) return 'release';
  return s.stage === 'draft' ? 'issues' : 'tasks';
}
export const stageSpecs = (store, k) => store.specs.filter(s => specStage(store, s) === k);

export function meeting(store, today) {
  const m = (store.meetings || []).filter(x => !x.ended && x.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  return m ? { ...m, now: m.date === today } : null;
}
export const kindOf = id => ({ T: 'tasks', I: 'issues', S: 'specs', M: 'metrics', X: 'experiments', H: 'hypotheses', D: 'decisions', B: 'builds' }[id?.[0]] || null);

/** Groups of one stage: [{k, c (r: waits on me, b: running, g: rest), L (records), label: [key, params]}]. A record sits in the first group it matches. */
export function groups(store, stage, me, lane = me, today) {
  const seen = new Set(), G = [], mine = lane === me, byDue = (a, b) => (a.due || '9').localeCompare(b.due || '9');
  const add = (k, c, label, L) => { L = L.filter(x => !seen.has(x.id)); L.forEach(x => seen.add(x.id)); if (L.length) G.push({ k, c, label, L }); };
  const meet = meeting(store, today);
  if (stage === 'issues') {
    const a = store.issues.filter(i => !confirmed(i)), inMeet = a.filter(i => meet && meet.issues.includes(i.id) && i.state !== 'hold');
    add('meet', inMeet.some(i => (i.deciders || []).includes(me)) ? 'r' : 'g', meet ? (meet.now ? ['gMeetToday'] : ['gMeet', { date: meet.date }]) : ['gMeetNone'], inMeet);
    add('spec', 'g', ['gSpecDraft'], stageSpecs(store, 'issues'));
    const shipped = new Set(store.specs.filter(s => s.stage === 'shipped' && s.kind === 'app').map(s => s.id));
    add('shipped', 'g', ['gShippedOpen'], a.filter(i => i.state !== 'hold' && (i.specs || []).some(s => shipped.has(s))));
    add('rest', 'g', ['gNoMeet'], a.filter(i => i.state !== 'hold'));
    add('hold', 'g', ['gHold'], a);
  }
  if (stage === 'tasks') {
    const a = store.tasks.filter(openTask), m = a.filter(t => t.owner === lane), ready = t => !waiting(store, t);
    if (mine) add('tome', 'r', ['gToMe'], a.filter(t => waitsOnMe(store, t, me)));
    add('late', mine ? 'r' : 'g', ['gLate'], m.filter(t => ready(t) && t.due && t.due < today));
    if (meet) add('soon', mine ? 'r' : 'g', ['gSoon'], m.filter(t => ready(t) && t.due && t.due <= meet.date).sort(byDue));
    add('due', 'g', ['gDue'], m.filter(t => ready(t) && t.due).sort(byDue));
    add('now', 'g', ['gNow'], m.filter(ready));
    add('wait', 'g', ['gWait'], m);
    add('bare', 'g', ['gBare'], stageSpecs(store, 'tasks').filter(s => !specTasks(store, s).some(openTask)));
    if (mine) add('nowho', 'g', ['gNoOwner'], a.filter(t => !t.owner));
  }
  if (stage === 'release') {
    const a = stageSpecs(store, 'release');
    for (const b of [...new Set(a.map(s => s.build).filter(Boolean))].sort()) add('b' + b, 'g', ['gBuild', { b: buildNo(b) }], a.filter(s => s.build === b && s.kind === 'app'));
    add('srv', 'g', ['gServer'], a.filter(s => s.kind === 'server'));
    add('nob', 'g', ['gNoBuild'], a);
  }
  if (stage === 'analysis') {
    for (const grp of ['core', 'marketing']) add('m-' + grp, 'g', [grp === 'core' ? 'gCore' : 'gMarketing'], store.metrics.filter(x => x.group === grp));
    add('exp', 'b', ['gExpRun'], store.experiments.filter(x => x.start));
    add('expw', 'g', ['gExpWait'], store.experiments);
    add('raw', 'g', ['gHypRaw'], store.hypotheses.filter(h => h.status === 'unverified'));
    add('nov', 'g', ['gHypNoValue'], store.hypotheses.filter(h => h.conditions.some(c => c.value == null)));
    add('ok', 'b', ['gHypTesting'], store.hypotheses);
  }
  return G;
}
export const buildNo = id => (id || '').replace(/^B-/, '');

export function count(store, stage) {
  if (stage === 'issues') return store.issues.filter(i => !confirmed(i)).length + stageSpecs(store, 'issues').length;
  if (stage === 'tasks') return store.tasks.filter(openTask).length + stageSpecs(store, 'tasks').filter(s => !specTasks(store, s).some(openTask)).length;
  if (stage === 'release') return stageSpecs(store, 'release').length;
  return store.experiments.length + store.hypotheses.length;
}

/** Open questions in team chat: asked of someone, not answered yet. */
export const questions = store => store.messages.filter(m => m.to && !m.answered_by);

/** "First things": who is waiting on me → meeting issues → past due → ready to start. At most three. */
export function firsts(store, me, today) {
  const A = [], G = Object.fromEntries(groups(store, 'tasks', me, me, today).map(g => [g.k, g.L])), meet = meeting(store, today);
  const by = {};
  questions(store).filter(q => q.to === me).forEach(q => (by[q.who] ??= []).push(q));
  for (const [who, L] of Object.entries(by)) A.push({ key: 'fQuestions', p: { who, n: L.length }, sub: L.map(q => q.title), act: 'answer', go: L[0].id, primary: true });
  const mi = meet ? store.issues.filter(i => meet.issues.includes(i.id) && !confirmed(i) && i.state !== 'hold' && (i.deciders || []).includes(me)) : [];
  if (mi.length) A.push({ key: 'fMeeting', p: { n: mi.length }, sub: mi.map(i => i.title), act: 'decide', go: mi[0].id, primary: true });
  if (G.tome) A.push({ key: 'fToMe', p: { n: G.tome.length }, sub: G.tome.map(t => t.title), act: 'reply', go: G.tome[0].id, primary: true });
  if (G.late) A.push({ key: 'fLate', p: { n: G.late.length }, sub: G.late.map(t => t.title), act: 'open', go: G.late[0].id });
  if (G.soon) A.push({ key: 'fSoon', p: { n: G.soon.length }, sub: G.soon.map(t => t.title), act: 'open', go: G.soon[0].id });
  if (G.now) A.push({ key: 'fNow', p: { n: G.now.length }, sub: G.now.slice(0, 3).map(t => t.title), act: 'pick', go: G.now[0].id });
  return A.slice(0, 3);
}

/* ── Actions: every change the page can make. act() mutates the store it is given (the Worker passes its copy). ── */
const LIMIT = { title: 140, text: 500, reason: 200 };
const clean = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const nextId = (rows, prefix, width = 4) => {
  const n = Math.max(0, ...rows.map(r => +(r.id.split('-')[1]) || 0)) + 1;
  return `${prefix}-${String(n).padStart(width, '0')}`;
};
const isDate = v => v === null || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v));
const fail = error => ({ ok: false, error });

/** clock: {today: 'YYYY-MM-DD', at: 'YYYY-MM-DDTHH:MM'} in the visitor's time zone (the Worker passes it). */
export function clock(timeZone = 'UTC', now = new Date()) {
  try {
    const f = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
    return { today: f.slice(0, 10), at: f.slice(0, 16).replace(' ', 'T') };
  } catch { return { today: todayUTC(now), at: now.toISOString().slice(0, 16) }; }
}

export function act(store, a, me, { today, at } = clock()) {
  if (!ROLES.includes(me)) return fail('unknownRole');
  const T = id => byId(store.tasks, id), I = id => byId(store.issues, id), S = id => byId(store.specs, id);
  const log = (target, kind, text) => store.logs.push({ id: nextId(store.logs, 'L'), target, date: today, by: me, kind, text });
  if (store.tasks.length > 300 || store.messages.length > 600 || store.issues.length > 200 || store.logs.length > 1200) return fail('full');
  switch (a?.type) {
    case 'task/add': {
      const title = clean(a.title, LIMIT.title);
      if (!title) return fail('empty');
      const owner = ROLES.includes(a.owner) ? a.owner : null, spec = a.spec && S(a.spec) ? a.spec : null;
      const t = { id: nextId(store.tasks, 'T'), title, owner, status: 'open', due: isDate(a.due) ? a.due : null, spec, waits: [], subtasks: [], created: today, ended: null, by: me };
      store.tasks.push(t);
      return { ok: true, id: t.id };
    }
    case 'task/status': {
      const t = T(a.id);
      if (!t || !TASK_STATES.includes(a.status)) return fail('bad');
      t.status = a.status; t.ended = a.status === 'open' ? null : today;
      log(t.id, 'change', `status → ${a.status}`);
      return { ok: true };
    }
    case 'task/due': {
      const t = T(a.id);
      if (!t || !isDate(a.due ?? null)) return fail('bad');
      t.due = a.due || null;
      return { ok: true };
    }
    case 'task/owner': {
      const t = T(a.id);
      if (!t || !(a.owner === null || ROLES.includes(a.owner))) return fail('bad');
      t.owner = a.owner;
      return { ok: true };
    }
    case 'task/subtask': {
      const t = T(a.id), s = t?.subtasks[a.i];
      if (!s) return fail('bad');
      s.done = !!a.done;
      return { ok: true };
    }
    case 'task/met': {
      const w = T(a.id)?.waits[a.i];
      if (!w || w.type !== 'role') return fail('bad');
      if (w.ref !== me) return fail('notYours');
      w.met = today;
      return { ok: true };
    }
    case 'log/add': {
      const text = clean(a.text, LIMIT.text);
      if (!text || !find(store, a.target)) return fail('empty');
      log(a.target, 'note', text);
      return { ok: true };
    }
    case 'issue/add': {
      const title = clean(a.title, LIMIT.title);
      if (!title) return fail('empty');
      const i = { id: nextId(store.issues, 'I'), title, note: '', deciders: [DECIDER], options: [], history: [], conclusion: '', state: null, based_on: null, specs: [], created: today };
      store.issues.push(i);
      const m = meeting(store, today);
      if (a.meeting !== false && m) byId(store.meetings, m.id).issues.push(i.id);
      return { ok: true, id: i.id };
    }
    case 'issue/conclude': {
      const i = I(a.id), text = clean(a.text, LIMIT.title);
      if (!i || !text || !['tentative', 'confirmed'].includes(a.state)) return fail('bad');
      if ((a.state === 'confirmed' || confirmed(i)) && me !== DECIDER) return fail('onlyDecider');
      i.history.push({ date: today, state: a.state, text, why: clean(a.why, LIMIT.text), by: me });
      i.conclusion = text; i.state = a.state;
      return { ok: true };
    }
    case 'issue/hold': {
      const i = I(a.id);
      if (!i || confirmed(i)) return fail('bad');
      i.state = i.state === 'hold' ? (i.history.at(-1)?.state ?? null) : 'hold';
      return { ok: true };
    }
    case 'spec/stage': {
      const s = S(a.id);
      if (!s || !SPEC_STAGES.includes(a.stage)) return fail('bad');
      if (me !== DECIDER) return fail('onlyDecider');
      s.stage = a.stage; log(s.id, 'change', `stage → ${a.stage}`);
      return { ok: true };
    }
    case 'spec/build': {
      const s = S(a.id);
      if (!s || !(a.build === null || byId(store.builds, a.build))) return fail('bad');
      if (me !== DECIDER) return fail('onlyDecider');
      s.build = a.build; log(s.id, 'change', `build → ${a.build ?? '-'}`);
      return { ok: true };
    }
    case 'exp/guess': {
      const x = byId(store.experiments, a.id);
      if (!x || !x.choices.includes(a.choice)) return fail('bad');
      x.guesses[me] = a.choice;
      return { ok: true };
    }
    case 'msg/post': {
      const text = clean(a.text, LIMIT.text);
      if (!text) return fail('empty');
      const q = a.reply_to && byId(store.messages, a.reply_to), answering = q && q.to === me && !q.answered_by;
      const to = !answering && ROLES.includes(a.to) && a.to !== me ? a.to : null;   // a reply answers a question; it is not a new one
      const m = { id: nextId(store.messages, 'C'), who: me, ai: false, at, text, to, title: to ? text.split(/[.?!\n]/)[0].slice(0, 48) : null, answered_by: null, reply_to: answering ? q.id : null };
      if (answering) q.answered_by = m.id;
      store.messages.push(m);
      return { ok: true, id: m.id };
    }
    case 'recheck/apply': {
      const { fixes } = evaluate(store, today);
      if (!fixes.length) return fail('nothing');
      const batch = nextId(store.undo.length ? store.undo.map(u => ({ id: u.batch })) : [], 'U', 3);
      for (const f of fixes) {
        const r = byId(store[f.collection], f.id);
        store.undo.push({ batch, time: at, rule: f.rule, collection: f.collection, id: f.id, field: f.field, before: r[f.field], after: f.value });
        r[f.field] = f.value;
      }
      return { ok: true, n: fixes.length, batch };
    }
    case 'recheck/undo': {
      const rows = store.undo.filter(u => u.batch === a.batch && !u.undone);
      if (!rows.length) return fail('nothing');
      let done = 0;
      for (const u of [...rows].reverse()) {
        const r = byId(store[u.collection], u.id);
        if (!r || !same(r[u.field], u.after)) { u.skipped = true; continue; }  // changed since the fix: left for a person
        r[u.field] = u.before; u.undone = at; done++;
      }
      return { ok: true, done, of: rows.length };
    }
    case 'recheck/ack': {
      const reason = clean(a.reason, LIMIT.reason), it = evaluate(store, today).items.find(i => i.key === a.key);
      if (!it || reason.length < 5) return fail('ackReason');
      store.acks[a.key] = { value: fingerprint(it.value), reason, date: today, by: me };
      return { ok: true };
    }
    case 'recheck/unack': {
      delete store.acks[a.key];
      return { ok: true };
    }
  }
  return fail('unknownAction');
}
