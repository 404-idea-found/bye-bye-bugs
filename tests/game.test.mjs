import test from 'node:test';
import assert from 'node:assert/strict';
import {families, synthesize} from '../audio.js';
import {BUGS, ROUND_SECONDS, bugSpeed, createGame, difficultyAt} from '../game.js';
import {createTracker} from '../camera.js';

test('existing audio voices are distinct and decay to silence', () => {
  const traces = new Set();
  for (const name of families) {
    const data = synthesize(name), peak = Math.max(...data.map(Math.abs));
    assert.ok(peak > .05 && peak < .9);
    assert.ok(Math.abs(data.at(-1)) < .001);
    traces.add(data.slice(100, 110).join(','));
  }
  assert.equal(traces.size, 8);
});

function testWorld(t) {
  let seed = 8974;
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const ctx = new Proxy({}, {get: () => () => {}});
  class Element {
    children = []; style = {setProperty() {}}; classList = {add() {}, remove() {}, toggle() {}};
    clientWidth = 1100; clientHeight = 650;
    setAttribute(key, value) { this[key] = value; }
    getContext() { return ctx; }
    append(el) { this.children.push(el); el.parent = this; }
    insertBefore(el) { this.append(el); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(e => e !== this); }
  }
  let next, clock = 0, frame = 0;
  globalThis.window = {};
  globalThis.document = {createElement: () => new Element()};
  globalThis.requestAnimationFrame = cb => { next = cb; return ++frame; };
  globalThis.cancelAnimationFrame = () => { next = null; };
  const stage = new Element(), hud = [], ends = [];
  const game = createGame(stage, {onHud: e => hud.push(e), onEnd: e => ends.push(e),
    settings: () => ({mute: true, reduced: false})});
  const advance = seconds => {
    for (let i = 0; i < Math.ceil(seconds * 60) && next; i++) {
      clock += 1000 / 60; next(clock);
    }
  };
  const bugs = () => stage.children[0].children.filter(e => e.className === 'pop-toy');
  const pos = el => {
    const [, x, y] = el.style.transform.match(/translate\(([-.\d]+)px,([-.\d]+)px\)/);
    const radius = parseFloat(el.style.width) / 2;
    return [(Number(x) + radius) / 1100, (Number(y) + radius) / 650];
  };
  const sync = () => { clock = performance.now(); };
  return {game, bugs, pos, advance, hud, ends, sync};
}

test('a round starts with both types only and replenishes a balanced population', t => {
  const {game, bugs, advance, sync} = testWorld(t);
  game.start(); sync();
  assert.equal(bugs().length, 4);
  assert.equal(bugs().filter(el => el['data-bug'] === 'roach').length, 2);
  assert.equal(bugs().filter(el => el['data-bug'] === 'mosquito').length, 2);
  assert.ok(bugs().every(el => /Catch a (cockroach|mosquito)/.test(el['aria-label'])));
  for (let round = 0; round < 12; round++) {
    bugs()[0].onclick();
    advance(.5);
    assert.equal(bugs().length, 4);
    assert.equal(bugs().filter(el => el['data-bug'] === 'roach').length, 2);
  }
  game.stop();
});

test('mosquitoes move faster and both types progressively accelerate', () => {
  for (const age of [0, 15, 30, 45, 60]) {
    assert.ok(bugSpeed('mosquito', age, 1100, 650) > bugSpeed('roach', age, 1100, 650) * 1.4);
  }
  for (const kind of Object.keys(BUGS)) {
    assert.ok(bugSpeed(kind, 30, 1100, 650) > bugSpeed(kind, 0, 1100, 650));
    assert.ok(bugSpeed(kind, 60, 1100, 650) > bugSpeed(kind, 30, 1100, 650));
  }
  assert.equal(difficultyAt(0), 1);
  assert.equal(difficultyAt(60), 1.8);
});

test('mouse and hand pinch both score correctly in the same round', t => {
  const {game, bugs, pos, hud, sync} = testWorld(t);
  game.start(); sync();
  const roach = bugs().find(el => el['data-bug'] === 'roach');
  roach.onclick();
  assert.equal(hud.at(-1).score, 100);
  assert.ok(!bugs().includes(roach));
  const mosquito = bugs().find(el => el['data-bug'] === 'mosquito');
  const point = pos(mosquito);
  assert.ok(game.move('hand', ...point));
  assert.ok(game.pinch('hand', ...point));
  assert.ok(!bugs().includes(mosquito));
  assert.equal(hud.at(-1).score, 250);
  assert.equal(hud.at(-1).caught, 2);
  assert.equal(hud.at(-1).combo, 2);
  roach.onclick(); mosquito.onclick();
  assert.equal(hud.at(-1).score, 250);
  game.stop();
});

test('simulated landmark pinch tracker catches a bug once while mouse remains available', t => {
  const {game, bugs, pos, hud, sync} = testWorld(t);
  game.start(); sync();
  const target = bugs()[0], [x, y] = pos(target);
  const tracker = createTracker({move: game.move, pinch: game.pinch, lost: game.lost});
  tracker.update([{x, y, pinch: .7, label: 'Left'}], 0);
  tracker.update([{x, y, pinch: .3, label: 'Left'}], 33);
  tracker.update([{x, y, pinch: .25, label: 'Left'}], 66);
  assert.equal(hud.at(-1).caught, 1);
  bugs()[0].onclick();
  assert.equal(hud.at(-1).caught, 2);
  game.stop();
});

test('pause preserves the timer and the round ends once after 60 active seconds', t => {
  const {game, bugs, hud, ends, sync, advance} = testWorld(t);
  game.start(); sync();
  assert.equal(hud.at(-1).time, ROUND_SECONDS);
  bugs()[0].onclick(); advance(20);
  assert.ok(hud.at(-1).time >= 40 && hud.at(-1).time <= 41);
  game.pause();
  const paused = hud.at(-1).time;
  bugs()[0].onclick(); advance(80);
  assert.equal(hud.at(-1).time, paused);
  assert.equal(hud.at(-1).caught, 1);
  assert.equal(ends.length, 0);
  game.resume(); sync(); advance(41);
  assert.equal(ends.length, 1);
  assert.equal(hud.at(-1).time, 0);
  assert.equal(ends[0].caught, 1);
  const finalScore = ends[0].score;
  bugs()[0].onclick(); advance(5);
  assert.equal(ends.length, 1);
  assert.equal(hud.at(-1).score, finalScore);
  game.start(); sync();
  assert.deepEqual(hud.at(-1), {score: 0, time: 60, combo: 0, caught: 0});
  game.stop();
});

test('camera can catch a recently highlighted bug after slight pinch drift', t => {
  const {game, bugs, pos, sync} = testWorld(t);
  game.start(); sync();
  const bug = bugs()[0], [x, y] = pos(bug), radius = parseFloat(bug.style.width) / 2;
  const direction = x < .5 ? 1 : -1;
  assert.ok(game.move('hand', x, y));
  const near = x + direction * (radius + 33) / 1100;
  assert.equal(game.move('hand', near, y), false);
  assert.ok(game.pinch('hand', near, y));
  assert.ok(!bugs().includes(bug));
  game.stop();
});

