import {roachToy, mosquitoToy} from './toys.js';
import {createGame} from './game.js';
import {createHandOverlay} from './hand-overlay.js';
import {startCamera} from './camera.js';

const $ = id => document.getElementById(id);
const defaults = {volume: .65, sfx: 1, musicVolume: .4, intensity: .8, quality: 'high',
  mute: false, music: false, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  indicators: true, handView: 'skeleton', sensitivity: .5};
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
const prefs = {...defaults, ...read('pop.preferences', {})};
function sync() {
  document.body.classList.toggle('reduced', prefs.reduced);
  for (const id of ['sound', 'guideSound']) {
    $(id).textContent = prefs.mute ? 'Sound off' : 'Sound on';
    $(id).setAttribute('aria-pressed', String(prefs.mute));
  }
  $('handLayer').hidden = !prefs.indicators;
  save('pop.preferences', prefs);
}
sync();
$('guideRoach').innerHTML = roachToy();
$('guideMosquito').innerHTML = mosquitoToy();

let screen = 'home', ended = false, resumeAfterDialog = false, noticeTimer;
let camStop, camAbort, overlay, cameraHands, device = '';
let lastScore = 0;
const dialog = $('dialog');

function renderHud({score, time, combo, caught}) {
  const seconds = Math.ceil(time);
  $('countdown').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  $('countdown').parentElement.classList.toggle('warning', seconds <= 10);
  $('score').textContent = score.toLocaleString('en-US');
  $('caught').textContent = String(caught);
  $('streak').textContent = combo > 1 ? '×' + combo : '—';
  $('rushAlert').hidden = !(seconds <= 10 && seconds > 8);
  if (score > lastScore && !prefs.reduced) {
    $('score').animate([{transform: 'scale(1.18)'}, {transform: 'scale(1)'}], {duration: 230});
  }
  lastScore = score;
}
const game = createGame($('stage'), {settings: () => prefs, onHud: renderHud, onEnd: summary});

function notify(message) {
  $('notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('notice').textContent = '', 4500);
}
function showScreen(next) {
  screen = next;
  for (const id of ['home', 'guide', 'play']) $(id).hidden = id !== next;
}
function closeForNavigation() {
  resumeAfterDialog = false;
  if (dialog.open) dialog.close();
  dialog.classList.remove('results');
  $('close').hidden = false;
}
function modal(title, html, {freeze = true, results = false} = {}) {
  if (!dialog.open) {
    resumeAfterDialog = freeze && screen === 'play' && !ended;
    if (resumeAfterDialog) game.pause();
    dialog.showModal();
  }
  dialog.classList.toggle('results', results);
  $('close').hidden = results;
  $('panel').innerHTML = '<h2 id="modalTitle">' + title + '</h2>' + html;
  if (results) $('again')?.focus();
}
function resumeIfNeeded() {
  if (resumeAfterDialog && screen === 'play' && !ended) game.resume();
  resumeAfterDialog = false;
}
function closeModal() {
  if (dialog.open) dialog.close();
  resumeIfNeeded();
}
dialog.addEventListener('close', () => { if (!dialog.open) resumeIfNeeded(); });
dialog.addEventListener('cancel', event => {
  if (ended && dialog.classList.contains('results')) event.preventDefault();
});
$('close').onclick = closeModal;

function home() {
  closeForNavigation();
  disableCamera(); game.stop(); ended = false;
  showScreen('home');
}
function guide() {
  closeForNavigation();
  disableCamera(); game.stop(); ended = false;
  showScreen('guide');
  $('guideTitle').setAttribute('tabindex', '-1');
  $('guideTitle').focus();
}
function start() {
  closeForNavigation();
  disableCamera(); game.stop(); ended = false; lastScore = 0;
  $('notice').textContent = '';
  $('rushAlert').hidden = true;
  showScreen('play');
  game.start();
}
$('coverStart').onclick = guide;
$('guideHome').onclick = home;
$('startGame').onclick = start;
$('back').onclick = home;

function summary(stats) {
  ended = true;
  disableCamera();
  const prior = Number(read('byeByeBugs.best', 0)) || 0;
  const best = Math.max(stats.score, prior);
  save('byeByeBugs.best', best);
  modal("Time's Up!", '<p class="result-tally">Final Score</p><strong class="results-score">' +
    stats.score.toLocaleString('en-US') + '</strong>' +
    '<div class="results-board"><dl><dt>Bugs Caught</dt><dd>' + stats.caught +
    '</dd><dt>Cockroaches</dt><dd>' + stats.roach + '</dd><dt>Mosquitoes</dt><dd>' +
    stats.mosquito + '</dd><dt>Best Combo</dt><dd>×' + stats.maxCombo +
    '</dd></dl></div><p class="results-high">' + (stats.score > prior ? 'New High Score! ' : 'High Score: ') +
    best.toLocaleString('en-US') + '</p><div class="modal-actions">' +
    '<button id="finish" class="small-button">Back to Home</button>' +
    '<button id="again" class="primary-button">Play Again</button></div>', {freeze: false, results: true});
  $('again').onclick = start;
  $('finish').onclick = home;
}

function toggleSound() { prefs.mute = !prefs.mute; sync(); }
$('sound').onclick = $('guideSound').onclick = toggleSound;
$('pause').onclick = () => {
  if (ended) return;
  modal('Paused', '<p>Take a breather. Your timer is paused.</p><div class="modal-actions">' +
    '<button class="small-button" id="restart">Start Over</button>' +
    '<button class="primary-button" id="resume">Resume Game</button></div>');
  $('resume').onclick = closeModal;
  $('restart').onclick = start;
};
$('help').onclick = () => {
  modal('How to Play', '<p><strong>Camera:</strong> Enable your camera, aim your hand at a bug, then pinch your thumb and index finger together. Release before your next pinch.</p>' +
    '<p><strong>Mouse:</strong> Click on a bug to catch it, or tap it on a touchscreen. Both controls work during the same round.</p>' +
    '<p>Catch cockroaches for 100 points and faster mosquitoes for 150 points. Both get quicker over the 60-second challenge.</p>' +
    '<div class="modal-actions"><button class="primary-button" id="resumeGuide">Resume Game</button></div>');
  $('resumeGuide').onclick = closeModal;
};

const views = {skeleton: 'Hand Overlay', camera: 'Camera View'};
function applyView() {
  $('view').value = prefs.handView in views ? prefs.handView : 'skeleton';
  $('play').classList.toggle('camera', $('view').value === 'camera');
  overlay?.redraw();
}
$('view').onchange = () => {
  prefs.handView = $('view').value;
  applyView(); sync();
};
function disableCamera() {
  const previous = camAbort;
  camAbort = null;
  previous?.abort();
  camStop?.(); camStop = null;
  cameraHands?.forEach(id => game.lost(id));
  cameraHands = null;
  overlay?.close(); overlay = null;
  $('play').classList.remove('camera');
  $('view').hidden = true;
  $('cam').textContent = 'Enable Camera';
  $('cam').dataset.state = 'off';
}
async function enableCamera() {
  disableCamera();
  const controller = camAbort = new AbortController();
  $('cam').textContent = 'Connecting… Cancel';
  $('cam').dataset.state = 'loading';
  overlay = createHandOverlay($('handLayer'), () => $('view').value);
  const tracked = cameraHands = new Set();
  let lastLoss = 0;
  const current = () => camAbort === controller && !controller.signal.aborted;
  try {
    const stop = await startCamera($('video'), {
      pose(id, hand, popped) {
        if (!current()) return;
        if (!tracked.size && $('notice').textContent.startsWith('Hand out of view')) $('notice').textContent = '';
        tracked.add(id); overlay?.update(id, hand, popped);
      },
      move: (...point) => current() && !dialog.open && game.move(...point),
      pinch: (...point) => current() && !dialog.open && game.pinch(...point),
      lost(id) {
        if (!current()) return;
        overlay?.lost(id); game.lost(id); tracked.delete(id);
        if (!tracked.size && performance.now() - lastLoss > 2500) {
          lastLoss = performance.now(); notify('Hand out of view. Show an open palm to return.');
        }
      },
      stopped() { if (current()) disableCamera(); },
      status(message) { if (current()) notify(message); }
    }, {signal: controller.signal, deviceId: device, sensitivity: prefs.sensitivity});
    if (!current()) { stop(); return; }
    camStop = stop;
    $('cam').textContent = 'Disable Camera';
    $('cam').dataset.state = 'on';
    $('view').hidden = false;
    applyView();
  } catch {
    if (current()) {
      disableCamera();
      notify('Camera unavailable. Check permissions, or keep clicking or tapping to play.');
    }
  }
}
$('cam').onclick = () => camAbort ? disableCamera() : enableCamera();

const controls = [['volume', 'Master Volume'], ['sfx', 'Sound Effects'], ['music', 'Background Music'],
  ['musicVolume', 'Music Volume'], ['sensitivity', 'Gesture Sensitivity'], ['intensity', 'Effect Intensity'],
  ['indicators', 'Hand Indicators'], ['reduced', 'Reduced Motion'], ['mute', 'Mute Audio']];
$('settings').onclick = async () => {
  modal('Settings', controls.map(([key, label]) => '<label>' + label +
    (typeof prefs[key] === 'boolean' ? '<input data-key="' + key + '" type="checkbox" ' + (prefs[key] ? 'checked' : '') + '>' :
      '<input data-key="' + key + '" type="range" min="0" max="1" step=".05" value="' + prefs[key] + '">') +
    '</label>').join('') + '<label>Graphics Quality<select data-key="quality"><option value="high">High</option><option value="low">Low</option></select></label>' +
    '<label>Camera<select id="devices"><option value="">Default camera</option></select></label>' +
    '<div class="modal-actions"><button class="small-button" id="full">Fullscreen</button>' +
    '<button class="small-button" id="calibrate">' + (camStop ? 'Recalibrate' : 'Enable Camera') + '</button>' +
    '<button class="primary-button" id="doneSettings">Done</button></div>');
  const panel = $('panel');
  panel.querySelector('[data-key=quality]').value = prefs.quality;
  panel.querySelectorAll('[data-key]').forEach(el => el.oninput = () => {
    prefs[el.dataset.key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    if (el.dataset.key === 'sensitivity') camStop?.setSensitivity(prefs.sensitivity);
    sync();
  });
  $('doneSettings').onclick = closeModal;
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { notify('Fullscreen is unavailable in this browser.'); }
  };
  const select = $('devices');
  select.onchange = () => { device = select.value; if (camStop) { closeModal(); enableCamera(); } };
  $('calibrate').onclick = () => { closeModal(); if (camStop) camStop.calibrate(); else enableCamera(); };
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    devices.filter(d => d.kind === 'videoinput' && d.deviceId).forEach((d, i) => select.add(new Option(d.label || 'Camera ' + (i + 1), d.deviceId)));
    select.value = device;
  } catch {}
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play' && !ended) {
    disableCamera();
    if (!dialog.open) $('pause').click();
  }
});
window.addEventListener('pagehide', disableCamera);

