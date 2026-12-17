import {scoreTarget} from './difficulty.js';
import {cn} from './language.js';
import {bugArt} from './faces.js';
import {createAssistance} from './assistance.js';
import {crossed, impact, paintImpact, celebrate} from './feedback.js';
import {makeAudio} from './audio.js';

export const ROUND_SECONDS = 60;
const compactArena = (width, height) => width < 760 || height < 350;
export const population = (width, height) => compactArena(width, height) ? 6 : 7;
export const BUGS = Object.freeze({
  roach: {name: 'Cockroach', points: 100, speed: 1, size: 1.08, color: '#e6a454', voice: 'crunch'},
  mosquito: {name: 'Mosquito', points: 150, speed: 1.48, size: .90, color: '#78becd', voice: 'smack'}
});
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const random = (min, max) => min + (max - min) * Math.random();
const artwork = kind => bugArt(kind);

export function difficultyAt(elapsed) {
  return 1 + .8 * Math.pow(clamp(elapsed / ROUND_SECONDS, 0, 1), 1.25);
}
export function bugSpeed(kind, elapsed, width, height, level = 1) {
  const base = clamp(Math.min(width, height) * .245, 62, 128);
  return base * BUGS[kind].speed * difficultyAt(elapsed) * 1.02 ** (level - 1);
}

export function createGame(stage, {onHud, onEnd, onPower = () => {}, onHint = () => {}, settings}) {
  const audio = makeAudio(settings);
  const layer = document.createElement('div');
  const canvas = document.createElement('canvas');
  layer.className = 'pop-layer';
  canvas.className = 'pop-fx';
  layer.append(canvas);
  const ctx = canvas.getContext('2d');
  const hands = new Map();

  const net = document.createElement('div');
  net.className = 'net-preview';
  layer.append(net);
  let level, goal, powers, powerKey, assistance, celebration;
  let marks = [], lastVibration = -1;
  // One paint can contain a net cast and several independent catches.
  // Keep only the highest new milestone for this frame, never a voice backlog.
  let pendingTier = -1;
  function announce(previous) {
    pendingTier = Math.max(pendingTier, crossed(previous, combo));
  }
  function showCelebration() {
    if (pendingTier < 0) return;
    const tier = pendingTier;
    pendingTier = -1;
    celebration?.el.remove();
    celebration = celebrate(layer, tier, settings());
    celebration.until = age + celebration.duration;
    audio.announce(celebration.voice);
  }
  function powerHud() {
    const remaining = key => powers[key] === null ? null : Math.max(0, Math.ceil(powers[key] - age));
    const state = {net: powers.net, freeze: remaining('freeze'), swarm: remaining('swarm')};
    const key = JSON.stringify(state);
    if (key === powerKey) return;
    powerKey = key;
    layer.classList.toggle('frozen', state.freeze > 0);
    net.hidden = !state.net;
    onPower(state);
  }
  function aimNet(x, y) {
    const left = clamp(x - width / 4, 0, width / 2);
    const top = clamp(y - height / 4, 0, height / 2);
    net.style.transform = 'translate(' + left + 'px,' + top + 'px)';
    return bugs.filter(b => b.x >= left && b.x <= left + width / 2 &&
      b.y >= top && b.y <= top + height / 2);
  }
  function cast(x, y) {
    const targets = aimNet(x, y);
    powers.net = false;
    powerHud();
    const prior = age - lastPop < 1.7 ? combo : 0;
    for (const bug of targets) catchBug(bug, true);
    if (targets.length) announce(prior);
    return true;
  }
  function transformBug(bug, kind) {
    if (bug.kind === kind) return;
    bug.sizeScale *= BUGS[kind].size / BUGS[bug.kind].size;
    bug.kind = kind;
    bug.r = radius(bug.sizeScale);
    bug.el.style.width = bug.el.style.height = 2 * bug.r + 'px';
    bug.el.setAttribute('aria-label', cn ? (kind==='roach'?'抓蟑螂':'抓蚊子') : 'Catch a ' + BUGS[kind].name.toLowerCase());
    bug.el.setAttribute('data-bug', kind);
    bug.el.innerHTML = artwork(kind);
    renderBug(bug);
  }
  function usePower(key) {
    if (!active || paused || powers[key] !== null) return;
    if (powers.net || age < powers.freeze || age < powers.swarm) return;
    assistance.dismiss();
    if (key === 'net') {
      powers.net = true;
      aimNet(width / 2, height / 2);
    } else if (key === 'freeze') powers.freeze = age + 5;
    else {
      powers.swarm = age + 10;
      bugs.forEach(b => transformBug(b, 'mosquito'));
    }
    powerHud();
  }

  let bugs = [], effects = [], echoes = [];
  let active = false, paused = false, raf, age = 0, prev, stats, lastPop, combo, spawnAt;
  let uid = 0, lastHud = '', width, height;

  function radius(sizeScale) {
    const diameter = clamp(Math.sqrt(width * height / population(width, height)) * .57, 76, 146);
    // The button and the artwork share the same size, including after rotation.
    const size = diameter * sizeScale;
    const target = compactArena(width, height) ? clamp(size * .67, 44, 84) : size;
    return Math.max(14, Math.min(target / 2, width * .2, height * .2));
  }
  function limits(r) {
    return {left: r + 4, right: Math.max(r + 4, width - r - 4),
      top: r + 4, bottom: Math.max(r + 4, height - r - 4)};
  }
  function resize() {
    const oldWidth = width, oldHeight = height;
    width = Math.max(1, layer.clientWidth);
    height = Math.max(1, layer.clientHeight);
    if (oldWidth && oldHeight && (oldWidth !== width || oldHeight !== height)) {
      for (const bug of bugs) {
        bug.r = radius(bug.sizeScale);
        const bounds = limits(bug.r);
        bug.x = clamp(bug.x * width / oldWidth, bounds.left, bounds.right);
        bug.y = clamp(bug.y * height / oldHeight, bounds.top, bounds.bottom);
        bug.el.style.width = bug.el.style.height = 2 * bug.r + 'px';
      }
      hands.clear();
      if (powers.net) aimNet(width/2,height/2);
      for (const bug of bugs) renderBug(bug);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, settings().quality === 'low' ? 1 : 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  function nearest(x, y, camera) {
    let best = null, bestDistance = Infinity;
    for (const bug of bugs) {
      const distance = Math.hypot(bug.x - x, bug.y - y);
      const reach = bug.r + (camera ? clamp(bug.r * .31, 18, 30) : 10);
      if (distance <= reach && distance < bestDistance) {
        best = bug;
        bestDistance = distance;
      }
    }
    return best;
  }
  function nextKind() {
    const roaches = bugs.filter(bug => bug.original === 'roach').length;
    const mosquitoes = bugs.length - roaches;
    return roaches <= mosquitoes ? 'roach' : 'mosquito';
  }
  function spawn(kind = nextKind()) {
    const sizeScale = BUGS[kind].size * random(.88, 1.08);
    const r = radius(sizeScale);
    const bounds = limits(r);
    const candidates = Array.from({length: 36}, () => ({
      x: random(bounds.left, bounds.right), y: random(bounds.top, bounds.bottom)
    }));
    const clearance = point => bugs.reduce((nearestBug, bug) =>
      Math.min(nearestBug, Math.hypot(bug.x - point.x, bug.y - point.y) / (r + bug.r)), Infinity);
    const {x, y} = candidates.reduce((best, point) => clearance(point) > clearance(best) ? point : best);
    const el = document.createElement('button');
    el.className = 'pop-toy';
    el.setAttribute('aria-label', cn ? (kind==='roach'?'抓蟑螂':'抓蚊子') : 'Catch a ' + BUGS[kind].name.toLowerCase());
    el.setAttribute('data-bug', kind);
    el.innerHTML = artwork(kind);
    el.style.width = el.style.height = 2 * r + 'px';
    layer.insertBefore(el, canvas);
    const heading = random(0, Math.PI * 2);
    const speed = bugSpeed(kind, age, width, height, level);
    const bug = {id: ++uid, original: kind, kind, x, y, r, sizeScale, el, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
      phase: random(0, 6), born: age < powers.freeze ? age - 1 : age, nextWander: 0, heading, turn: 0, focus: null};
    if (age < powers.swarm) transformBug(bug, 'mosquito');
    el.onclick = e => {
      if (e?.detail && e.pointerType === 'touch') return;
      audio.unlock();
      if (!powers.net) return catchBug(bug);
      if (!e?.detail) { e?.stopPropagation(); cast(bug.x, bug.y); }
    };
    bugs.push(bug);
    renderBug(bug);
    return bug;
  }
  function hud() {
    const event = {score: stats.score, time: Math.ceil(Math.max(0, ROUND_SECONDS - age)),
      combo, caught: stats.caught};
    const key = JSON.stringify(event);
    if (key !== lastHud) { lastHud = key; onHud(event); }
  }
  function burst(bug, label) {
    const intensity = settings().intensity ?? 1;
    if (intensity > 0) {
      marks.push(impact(bug, settings()));
      if (marks.length > 12) marks.shift();
    }
    const compact = compactArena(width,height);
    const margin = compact ? 36 : 88;
    if (compact) label = '+' + BUGS[bug.kind].points;
    effects = effects.filter(e => Math.abs(e.x-bug.x) > margin*1.6 || Math.abs(e.y-(bug.y-bug.r*.8)) > 28);
    effects.push({x: clamp(bug.x, margin, width-margin), y: clamp(bug.y - bug.r * .8, 27, height-19), vx: 0, vy: settings().reduced ? 0 : -38,
      life: .8, label, color: BUGS[bug.kind].color, punch: settings().reduced ? 0 : intensity});
    if (effects.length > 10) effects.splice(0, effects.length - 10);
  }
  function catchBug(bug, batch = false) {
    if (!active || paused || !bugs.includes(bug)) return false;
    bugs.splice(bugs.indexOf(bug), 1);
    bug.el.remove();
    if (!settings().reduced && (settings().intensity ?? 1) > 0) {
      const echo = document.createElement('div');
      echo.className = 'pop-echo ' + bug.kind;
      echo.innerHTML = artwork(bug.kind);
      echo.style.cssText = 'left:' + (bug.x - bug.r) + 'px;top:' + (bug.y - bug.r) + 'px;width:' + 2 * bug.r + 'px;height:' + 2 * bug.r + 'px';
      echo.style.setProperty('--rotation',bug.angle+'deg');
      echo.style.setProperty('--force', settings().intensity ?? .8);
      layer.insertBefore(echo, canvas);
      echoes.push({el: echo, until: age + .55});
      if (echoes.length > 6) echoes.shift().el.remove();
    }
    const type = BUGS[bug.kind];
    stats.caught++;
    stats[bug.kind]++;
    stats.score += type.points;
    combo = age - lastPop < 1.7 ? combo + 1 : 1;
    lastPop = age;
    stats.maxCombo = Math.max(combo, stats.maxCombo);
    burst(bug, (cn ? '抓到了！+' : bug.kind === 'mosquito' ? 'ZAP! +' : 'SQUISH! +') + type.points);
    audio.play(type.voice, 1, bug.x / width);
    assistance.caught(age);
    if (!batch) announce(combo-1);
    if (bugs.length === population(width, height) - 1) spawnAt = age + .14;
    hud();
    return true;
  }
  function drawEffects(dt) {
    showCelebration();
    ctx.clearRect(0, 0, width, height);
    marks = marks.filter(mark => paintImpact(ctx,mark,dt));
    if (celebration && age >= celebration.until) {
      celebration.el.remove();
      celebration=null;
    }
    effects = effects.filter(effect => {
      effect.life -= dt;
      if (effect.life <= 0) return false;
      effect.y += effect.vy * dt;
      ctx.save();
      ctx.translate(effect.x, Math.max(19,effect.y));
      ctx.globalAlpha = Math.min(1, effect.life * 4);
      const elapsed = .8 - effect.life;
      const stretch = 1 + effect.punch * Math.exp(-elapsed * 10) * Math.sin(elapsed * 34 - .65) * .42;
      ctx.scale(stretch, 1 / Math.sqrt(stretch));
      ctx.font = compactArena(width,height) ? '900 18px system-ui' : '900 22px ui-rounded, system-ui';
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.lineWidth = 7; ctx.strokeStyle = '#643920'; ctx.strokeText(effect.label, 0, 1);
      ctx.lineWidth = 3; ctx.strokeStyle = '#fffaf1'; ctx.strokeText(effect.label, 0, 0);
      ctx.fillStyle = '#ffc64e'; ctx.fillText(effect.label, 0, 0);
      ctx.restore(); return true;
    });
  }
  function renderBug(bug) {
    const reduced = settings().reduced;
    const scale = clamp((age - bug.born) * 7, .42, 1);
    const wobble = reduced ? 0 : Math.sin(age * (bug.kind === 'mosquito' ? 12 : 9) + bug.phase) * 5;
    const angle = Math.atan2(bug.vy, bug.vx) * 180 / Math.PI + 90 + wobble;
    bug.angle=angle;
    bug.el.classList.toggle('approach', !!bug.focus);
    bug.el.style.transform = 'translate(' + (bug.x - bug.r) + 'px,' + (bug.y - bug.r) + 'px) rotate(' + angle + 'deg) scale(' + scale + ')';
  }
  function step(now) {
    if (!active || paused) return;
    const elapsed = Math.max(0, (now - prev) / 1000);
    const dt = Math.min(.04, elapsed);
    prev = now;
    const wasSwarm = age < powers.swarm;
    age = Math.min(ROUND_SECONDS, age + elapsed);
    if (age >= ROUND_SECONDS) {
      assistance.dismiss(); audio.silence(); audio.play('finish'); hud(); active = false; hands.clear(); onEnd({...stats}); return;
    }
    if (wasSwarm && age >= powers.swarm) bugs.forEach(b => transformBug(b, b.original));
    powerHud();
    resize();
    echoes = echoes.filter(echo => {
      if (age < echo.until) return true;
      echo.el.remove(); return false;
    });
    const capacity = population(width, height);
    if (bugs.length > capacity) {
      const extra = bugs.findIndex(b => b.original === 'roach');
      bugs.splice(extra, 1)[0].el.remove();
    }
    if (bugs.length < capacity && age >= spawnAt) {
      spawn();
      spawnAt = age + .14;
    }
    const reduced = settings().reduced;
    for (const bug of bugs) {
      if (age < powers.freeze) {
        bug.el.classList.toggle('approach', [...hands.values()].some(hand => hand.focus === bug));
        continue;
      }
      const bounds = limits(bug.r), flying = bug.kind === 'mosquito';
      if (age >= bug.nextWander) {
        bug.heading += random(flying ? -.95 : -.60, flying ? .95 : .60);
        bug.turn = random(flying ? -2.4 : -1.5, flying ? 2.4 : 1.5);
        bug.nextWander = age + random(flying ? .3 : .5, flying ? .75 : 1.15);
      }
      bug.heading += bug.turn * dt * (reduced ? .25 : 1);
      const speed = bugSpeed(bug.kind, age, width, height, level) * (reduced ? .35 : 1) * (bug.focus ? .85 : 1);
      const stride = 1 + .09 * Math.sin(age * (flying ? 14 : 9) + bug.phase);
      const blend = 1 - Math.exp(-dt * 5);
      bug.vx += (Math.cos(bug.heading) * speed * stride - bug.vx) * blend;
      bug.vy += (Math.sin(bug.heading) * speed * stride - bug.vy) * blend;
      bug.x += bug.vx * dt; bug.y += bug.vy * dt;
      if (bug.x < bounds.left || bug.x > bounds.right) { bug.vx *= -.8; bug.heading = Math.PI - bug.heading; }
      if (bug.y < bounds.top || bug.y > bounds.bottom) { bug.vy *= -.8; bug.heading = -bug.heading; }
      bug.x = clamp(bug.x, bounds.left, bounds.right);
      bug.y = clamp(bug.y, bounds.top, bounds.bottom);
      for (const other of bugs) {
        if (other.id <= bug.id) continue;
        const dx = other.x - bug.x, dy = other.y - bug.y, distance = Math.hypot(dx, dy) || 1;
        const overlap = (bug.r + other.r) * .78 - distance;
        if (overlap <= 0) continue;
        const push = Math.min(overlap, 30) * dt * 2.5;
        bug.x -= dx / distance * push; bug.y -= dy / distance * push;
        other.x += dx / distance * push; other.y += dy / distance * push;
      }
      bug.focus = [...hands.values()].find(hand => hand.focus === bug);
      renderBug(bug);
    }
    if (age - lastPop >= 1.7) combo = 0;
    assistance.tick(age,stats,powers,bugs,width,height,goal,ROUND_SECONDS);
    drawEffects(elapsed); hud(); raf = requestAnimationFrame(step);
  }
  function move(id, nx, ny) {
    if (!active || paused) return false;
    const x = nx * width, y = ny * height, focus = nearest(x, y, id !== 'mouse'), previous = hands.get(id);
    if (powers.net) return aimNet(x, y).length > 0;
    hands.set(id, {x, y, focus, recent: focus ?? previous?.recent, seenAt: focus ? age : previous?.seenAt});
    return Boolean(focus);
  }
  function pinch(id, nx, ny) {
    if (!active || paused) return false;
    const x = nx * width, y = ny * height, hand = hands.get(id);
    assistance.attempt(age);
    if (powers.net) return cast(x, y);
    const direct = nearest(x, y, true), recent = hand?.recent;
    const stillNear = recent && bugs.includes(recent) && age - hand.seenAt <= .18 &&
      Math.hypot(recent.x - x, recent.y - y) <= recent.r + 38;
    const target = direct ?? (stillNear ? recent : null);
    if (!target) return false;
    hands.delete(id);
    return catchBug(target);
  }
  // Resolve touch on contact, before a moving button can leave the finger.
  layer.onpointerdown = e => {
    if (!active || paused || e.button !== 0) return;
    assistance.attempt(age);
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    audio.unlock();
    const box = layer.getBoundingClientRect();
    const x = e.clientX-box.left, y = e.clientY-box.top;
    const prior = stats.caught;
    if (powers.net) cast(x,y);
    else catchBug(nearest(x,y,false));
    if (stats.caught > prior && !settings().reduced && age-lastVibration > .13) {
      lastVibration=age;
      navigator.vibrate?.(9);
    }
  };
  layer.onclick = e => {
    if (e.pointerType === 'touch') return;
    if (!active || paused || !powers.net) return;
    const rect = layer.getBoundingClientRect();
    cast(e.clientX - rect.left, e.clientY - rect.top);
  };
  layer.onpointermove = e => {
    if (e.pointerType !== 'mouse') return;
    const rect = layer.getBoundingClientRect();
    move('mouse', (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  };
  layer.onpointerleave = () => hands.delete('mouse');

  function stop() {
    cancelAnimationFrame(raf); active = false; paused = false; hands.clear(); audio.silence();
    bugs.forEach(bug => bug.el.remove()); echoes.forEach(echo => echo.el.remove());
    assistance?.interrupt();
    pendingTier = -1; celebration?.el.remove(); celebration=null;
    bugs = []; echoes = []; effects = []; marks=[]; layer.remove();
    ctx.clearRect(0,0,width,height);
  }
  return {
    usePower, unlockAudio: audio.unlock,
    start(nextLevel = 1, target = scoreTarget(nextLevel)) {
      level = nextLevel;
      goal = target;
      powers = {net: null, freeze: null, swarm: null};
      powerKey = '';
      stop();
      lastVibration=-1;
      assistance=createAssistance(onHint);
      stage.append(layer); active = true; age = 0; lastHud = ''; resize(); audio.unlock();
      powerHud();
      stats = {score: 0, caught: 0, roach: 0, mosquito: 0, maxCombo: 0};
      combo = 0; lastPop = -5; spawnAt = 0;
      while (bugs.length < population(width, height)) {
        const bug = spawn(); bug.born = -1; renderBug(bug);
      }
      prev = performance.now(); hud(); raf = requestAnimationFrame(step);
    },
    pause() { if (!active || paused) return; paused = true; pendingTier = -1; assistance.interrupt(); cancelAnimationFrame(raf); hands.clear(); audio.silence(); },
    resume() { if (!active || !paused) return; paused = false; prev = performance.now(); raf = requestAnimationFrame(step); },
    stop, move, pinch,
    syncAudio:audio.sync,
    lost(id) {
      hands.delete(id);
      if (![...hands.keys()].some(key => key !== 'mouse')) assistance?.interrupt();
    }
  };
}

