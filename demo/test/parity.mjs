#!/usr/bin/env node
// input: demo/public/seed.js, ledger.js, i18n.js, files.js, files/; examples/store.json; tools/recheck.py with examples/rules.py
// output: pass/fail lines; exit 0 when the demo and the Python tools agree, 1 otherwise
//
// Checks that the demo shows what the repository's tools compute:
//   1. examples/store.json equals the demo's starting data on SNAPSHOT_DAY (same records, English text)
//   2. on that store, the demo's recheck gives the same fixes and items, word for word, as tools/recheck.py
//   3. the demo's own starting data (dated today) also matches tools/recheck.py
//   4. a fix the demo applies can be undone; a field only a person sets is never changed by recheck/apply
//   5. both languages have the same screen-text keys
//   6. every file in the shared folder exists in demo/public/files/ with the size the list shows
// Usage: node demo/test/parity.mjs            (from the repository root or anywhere)
//        node demo/test/parity.mjs --write    (rewrite examples/store.json from the seed, then check)

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, toRulesStore, act, todayUTC } from '../public/ledger.js';
import { seed, SNAPSHOT_DAY } from '../public/seed.js';
import { STR, itemText } from '../public/i18n.js';
import { FILES } from '../public/files.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const storePath = join(root, 'examples', 'store.json');
const failed = [];
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : `\n  ${detail}`}`); if (!ok) failed.push(name); };
// tools/recheck.py dates by the local calendar (date.today()); the Worker uses UTC. Compare on the local day.
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pyRepr = v => (typeof v === 'string' ? `'${v}'` : JSON.stringify(v));

function demoLines(store) {
  const { fixes, items } = evaluate(store, localDay());
  return [
    ...fixes.map(f => `WILL FIX: ${f.collection}/${f.id}.${f.field} = ${pyRepr(f.value)} (${f.why})`),
    ...items.map(i => `RECHECK [${i.key}] ${itemText(i, 'en')}`),
    `${fixes.length} fix(es), ${items.length} item(s) for a person`,
  ];
}
function pythonLines(store) {
  const dir = mkdtempSync(join(tmpdir(), 'tl-parity-'));
  try {
    const p = join(dir, 'store.json');
    writeFileSync(p, JSON.stringify(store, null, 1) + '\n');
    return execFileSync('python3', [join(root, 'tools', 'recheck.py'), '--store', p, '--rules', join(root, 'examples', 'rules.py')], { encoding: 'utf8' }).trim().split('\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const diff = (a, b) => a.map((l, i) => (l === b[i] ? null : `demo: ${l}\n  python: ${b[i] ?? '(none)'}`)).filter(Boolean).concat(b.length > a.length ? b.slice(a.length).map(l => `python only: ${l}`) : []).join('\n  ');

// 1. examples/store.json is the seed on SNAPSHOT_DAY
const snapshot = toRulesStore(seed(SNAPSHOT_DAY), 'en');
if (process.argv.includes('--write')) writeFileSync(storePath, JSON.stringify(snapshot, null, 1) + '\n');
const onDisk = JSON.parse(readFileSync(storePath, 'utf8'));
check('examples/store.json equals the demo seed', JSON.stringify(onDisk) === JSON.stringify(snapshot), 'run: node demo/test/parity.mjs --write');

// 2-3. same output as tools/recheck.py, on the example store and on today's seed
for (const [name, store] of [['examples/store.json', onDisk], ["the demo's starting data", toRulesStore(seed(localDay()), 'en')]]) {
  const a = demoLines(store), b = pythonLines(store);
  check(`recheck on ${name}: demo and tools/recheck.py agree (${a.at(-1)})`, a.join('\n') === b.join('\n'), diff(a, b));
}

// 4. apply, undo, human-only fields
const s = seed(todayUTC()), before = JSON.stringify(s.specs);
const applied = act(s, { type: 'recheck/apply' }, 'engineering');
check('recheck/apply fills the blank build commit', applied.ok && s.builds.find(b => b.id === 'B-14').commit === 'tag:B-14-submitted');
check('recheck/apply leaves human-only fields (spec stage, release) alone', JSON.stringify(s.specs) === before);
check('recheck/apply leaves a conflicting value alone', s.builds.find(b => b.id === 'B-13').commit === 'tag:B-12-submitted');
const undone = act(s, { type: 'recheck/undo', batch: applied.batch }, 'engineering');
check('recheck/undo restores the blank', undone.ok && s.builds.find(b => b.id === 'B-14').commit === '');
check('only Product confirms an issue', !act(s, { type: 'issue/conclude', id: 'I-0015', text: 'Pages', state: 'confirmed' }, 'design').ok && act(s, { type: 'issue/conclude', id: 'I-0015', text: 'Pages', state: 'confirmed' }, 'product').ok);
const k = evaluate(s, todayUTC()).items[0].key;
check('an acknowledged item needs a reason', !act(s, { type: 'recheck/ack', key: k, reason: 'ok' }, 'product').ok && act(s, { type: 'recheck/ack', key: k, reason: 'checked with the team' }, 'product').ok);

// 5. screen text in both languages
const en = Object.keys(STR.en).sort(), ko = Object.keys(STR.ko).sort();
check('English and Korean screen text have the same keys', JSON.stringify(en) === JSON.stringify(ko), `only en: ${en.filter(x => !ko.includes(x))} | only ko: ${ko.filter(x => !en.includes(x))}`);

// 6. the shared folder: every listed file is there, with the size shown
const flat = f => (f.items ? f.items.flatMap(flat) : [f]), perLang = v => (typeof v === 'object' ? [v.en, v.ko] : [v]);
const wrong = flat(FILES).flatMap(f => perLang(f.src).map((src, i) => { const n = statSync(join(root, 'demo', 'public', 'files', src), { throwIfNoEntry: false })?.size; return n === perLang(f.size)[i] ? null : `${src}: listed ${perLang(f.size)[i]}, found ${n ?? 'no file'}`; })).filter(Boolean);
check('shared files exist with the listed sizes', !wrong.length, wrong.join(' | '));

console.log(`parity: ${failed.length ? `${failed.length} failed` : 'pass'}`);
process.exit(failed.length ? 1 : 0);
