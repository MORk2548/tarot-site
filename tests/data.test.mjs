// Checks the card and reading data in script.js. Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);

// script.js is browser code, so give it a DOM that swallows every call and run the real file.
const stub = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => '' : stub),
  apply: () => stub,
  construct: () => stub,
});
const ctx = vm.createContext({ document: stub, location: stub, history: stub, navigator: stub, innerWidth: 800, innerHeight: 600, devicePixelRatio: 1, addEventListener: stub, scrollTo: stub, matchMedia: stub, setTimeout: () => 0, clearTimeout: stub, setInterval: () => 0, clearInterval: stub, requestAnimationFrame: () => 0, performance: { now: () => 0 } });
ctx.window = ctx;
const src = readFileSync(new URL('script.js', root), 'utf8');
const D = vm.runInContext(`${src}\n;({ C, EN, IMG, AIM, T, V, VX, POS, POSX, ADV, LUCK_C, LUCK_I, GREET, BYE, dailyCards })`, ctx);

const TONES = 3; // 0 good, 1 neutral, 2 careful: reading() picks V/VX/ADV by this index
const nonEmpty = (s, what) => assert.ok(typeof s === 'string' && s.trim().length > 0, `${what} is empty`);

test('78 cards, each [name, emoji, tone, upright, reversed]', () => {
  assert.equal(D.C.length, 78);
  D.C.forEach((c, i) => {
    assert.equal(c.length, 5, `card ${i} has ${c.length} fields`);
    nonEmpty(c[0], `card ${i} name`);
    nonEmpty(c[1], `card ${i} emoji`);
    assert.ok([1, 0, -1].includes(c[2]), `card ${i} (${c[0]}) tone is ${c[2]}`);
    nonEmpty(c[3], `card ${i} (${c[0]}) upright meaning`);
    nonEmpty(c[4], `card ${i} (${c[0]}) reversed meaning`);
  });
  assert.equal(new Set(D.C.map(c => c[0])).size, 78, 'card names repeat');
});

test('every card index has an English name, an image file and an Aim meaning', () => {
  assert.equal(D.EN.length, 78);
  assert.equal(new Set(D.EN).size, 78, 'English names repeat');
  assert.equal(D.EN[0], 'The Fool');
  assert.equal(D.EN[21], 'The World');
  assert.equal(D.IMG.length, 78);
  D.IMG.forEach((p, i) => assert.ok(existsSync(new URL(p, root)), `card ${i} image ${p} is missing`));
  assert.equal(D.AIM.length, 78);
  D.AIM.forEach((a, i) => { nonEmpty(a[0], `AIM ${i} upright`); nonEmpty(a[1], `AIM ${i} reversed`) });
});

test('every topic has a summary and extras for all three tones', () => {
  const topics = Object.keys(D.T);
  assert.equal(topics.length, 11);
  for (const k of topics) {
    assert.equal(D.T[k].length, 2, `T.${k}`);
    assert.equal(D.V[k]?.length, TONES, `V.${k}`);
    D.V[k].forEach((s, t) => nonEmpty(s, `V.${k}[${t}]`));
    assert.equal(D.VX[k]?.length, TONES, `VX.${k}`);
    D.VX[k].forEach((a, t) => { assert.ok(a.length > 0, `VX.${k}[${t}] is empty`); a.forEach((s, j) => nonEmpty(s, `VX.${k}[${t}][${j}]`)) });
  }
});

test('every spread size has one position name per card', () => {
  for (const pos of [D.POS, ...Object.values(D.POSX)])
    for (const n of [1, 2, 3]) {
      assert.equal(pos[n]?.length, n, `positions for ${n} cards`);
      pos[n].forEach((s, j) => nonEmpty(s, `position ${n}.${j}`));
    }
  for (const k of Object.keys(D.POSX)) assert.ok(k in D.T, `POSX.${k} is not a topic`);
});

test('advice and luck lists are filled', () => {
  assert.equal(D.ADV.length, TONES);
  D.ADV.forEach((a, t) => { assert.ok(a.length > 0, `ADV[${t}] is empty`); a.forEach(s => nonEmpty(s, `ADV[${t}]`)) });
  for (const [name, list] of Object.entries({ LUCK_C: D.LUCK_C, LUCK_I: D.LUCK_I, GREET: D.GREET, BYE: D.BYE })) {
    assert.ok(list.length > 0, `${name} is empty`);
    list.forEach(s => nonEmpty(s, name));
  }
});

test('the daily reading draws the same cards all day and different cards on other days', () => {
  const day = D.dailyCards('2026-12-11', 3);
  assert.deepEqual(D.dailyCards('2026-12-11', 3), day, 'same day gave different cards');
  assert.equal(new Set(day.map(x => x.i)).size, 3, 'a card was drawn twice');
  const days = Array.from({ length: 60 }, (_, k) => JSON.stringify(D.dailyCards(new Date(Date.UTC(2027, 0, 1 + k)).toISOString().slice(0, 10), 3)));
  assert.equal(new Set(days).size, 60, 'two days drew the same spread');
  day.concat(...Array.from({ length: 60 }, (_, k) => D.dailyCards(`d${k}`, 3))).forEach(x => assert.ok(Number.isInteger(x.i) && x.i >= 0 && x.i < 78, `card index ${x.i}`));
});
