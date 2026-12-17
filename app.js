import {makeMusic} from './music.js';
import {cn, tr, say, translate, bindTranslations, setLanguage} from './language.js';
import {current, finish, setupRecords, displayRecord} from './records.js';
import {sweep} from './swarm.js';
import {setupFaces} from './faces.js';
import {mosquitoToy} from './toys.js';
import {createGame} from './game.js';
import {scoreTarget, nextTarget, SCORE_CONFIG} from './difficulty.js';
import {createHandOverlay} from './hand-overlay.js';
import {startCamera} from './camera.js';

const $ = id => document.getElementById(id);
const translatePage = bindTranslations(document.body);
const coverImage = document.querySelector('.cover img');
const englishAlt = coverImage.alt;
const guideIntro = document.querySelector('.guide-heading p');
const formatGoal = points => points.toLocaleString('en-US');

function applyLanguage() {
  document.documentElement.lang = say('en', 'zh-CN');
  document.title = say('Bye Bye Bugs!', '灭虫公司');
  coverImage.alt = say(englishAlt, '灭虫公司，伸手抓住小虫子');
  for (const el of document.querySelectorAll('.wordmark')) {
    el.innerHTML = say('Bye Bye <strong>Bugs!</strong>', '灭虫<strong>公司</strong>');
  }
  for (const id of ['en','cn']) $(id).setAttribute('aria-pressed', String(cn === (id==='cn')));
  translatePage();
  renderTools();
  displayRecord();
  sync();
}
for (const id of ['en','cn']) {
  $(id).onclick=()=>{
    if ($(id).getAttribute('aria-pressed')==='true') return;
    setLanguage(id);
    applyLanguage();
  };
}
const defaults = {volume: .65, sfx: 1, musicVolume: .4, intensity: .8, quality: 'high',
  mute: false, bgm: true, effects: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  indicators: true, handView: 'skeleton', sensitivity: .5};
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
const prefs = {...defaults, ...read('pop.preferences', {})};
const music = makeMusic($('soundtrack'),()=>{prefs.bgm=false;sync();});
function sync() {
  music.sync(prefs);
  game.syncAudio();
  document.body.classList.toggle('reduced', prefs.reduced);
  for (const id of ['sound', 'guideSound']) {
    const enabled=prefs.effects && !prefs.mute && prefs.sfx>0 && prefs.volume>0;
    $(id).textContent = say('SFX ','音效 ')+(enabled?'ON':'OFF');
    $(id).setAttribute('aria-pressed',String(enabled));
  }
  for(const id of ['music','guideMusic']) {
    const enabled=prefs.bgm && !prefs.mute && prefs.musicVolume>0 && prefs.volume>0;
    $(id).textContent=say('BGM ','音乐 ')+(enabled?'ON':'OFF');
    $(id).setAttribute('aria-pressed',String(enabled));
  }
  $('handLayer').hidden = !prefs.indicators;
  save('pop.preferences', prefs);
}


let screen = 'home', ended = false, resumeAfterDialog = false, noticeTimer;
let camStop, camAbort, overlay, cameraHands, device = '';
let lastScore = 0, level = 1, roundGoal = scoreTarget(1), cameraStart = false;
const toolDefinitions = [
  ['net', 'Wide Net', 'Next catch', 'Your next catch scoops up every bug in a quarter of the arena.', 'M4 5h18v14H4z M4 12h18M10 5v14M16 5v14M22 19l6 8'],
  ['freeze', 'Freeze', '5s', 'Freeze all bugs for 5 seconds.', 'M16 2v28M4 9l24 14M4 23L28 9M12 5l4 4 4-4M12 27l4-4 4 4M5 14l5-2-1-5M23 25l-1-5 5-2M5 18l5 2-1 5M23 7l-1 5 5 2'],
  ['swarm', 'Swarm', '10s', 'Turn all bugs into mosquitoes for 10 seconds.']
];
let tools;
function renderTools() {
  tools = toolDefinitions.map(([key,name,label,description,path]) =>
    [key,tr(name),tr('Ready'),tr(description),path]);
  $('powerGuide').replaceChildren();
  $('tools').replaceChildren();
  for (const [key, name, label, description, path] of tools) {
    const icon = path ? '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="' + path + '"/></svg>' : mosquitoToy();
    const title = '<span class="tool-icon" aria-hidden="true">' + icon + '</span><b>' + name + '</b>';
    const brief=key==='net' ? tr('Catch multiple bugs at once!') : description;
    $('powerGuide').insertAdjacentHTML('beforeend', '<div title="' + description + '" class="' + key + '">' + title + '<small>' + brief + '</small></div>');
    $('tools').insertAdjacentHTML('beforeend', '<button class="' + key + '" id="' + key + '" title="' + description + '">' + title + '<small>' + label + '</small></button>');
    $(key).onclick = () => game.usePower(key);
  }
}
function renderPower(state) {
  const busy = Object.values(state).some(Boolean);
  for (const [key, , label] of tools) {
    const value = state[key], button = $(key);
    button.disabled = busy || value !== null;
    button.classList.toggle('active', !!value);
    button.querySelector('small').textContent = value ? (key === 'net' ? tr('Active') : say(value+'s left','剩 '+value+' 秒')) : value !== null ? tr('Used') : busy ? tr('Locked') : label;
  }
}
const dialog = $('dialog');

function renderHud({score, time, combo, caught}) {
  const cleared = score >= roundGoal;
  $('levelGoal').textContent = cn ? '第 '+level+' 关'+(cleared?' · 已达标':'') : 'LV '+level+(cleared?' · CLEARED':'');
  $('levelGoal').parentElement.classList.toggle('clear', cleared);
  const seconds = Math.ceil(time);
  $('countdown').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  $('countdown').parentElement.classList.toggle('warning', seconds <= 10);
  $('score').textContent = score.toLocaleString('en-US');
  $('caught').textContent = String(caught);
  $('streak').textContent = combo > 1 ? '×' + combo : '—';
  $('rushAlert').hidden = !(seconds <= 10 && seconds > 8);
  if (score > lastScore && !prefs.reduced) {
    $('score').animate([{transform: 'scale(1.05,1.18)'}, {transform: 'scale(1)'}], {duration: 230});
  }
  lastScore = score;
}
const hints = {
  freeze: ['Try Freeze! Stop the bugs for 5 seconds.', '试试冰冻道具！让虫子停下来5秒。'],
  net: ['Try Wide Net to catch more bugs at once!', '试试大网道具！一次抓住更多虫子。'],
  swarm: ['Try Swarm! Mosquitoes score 150 each.', '试试蚊群！每只蚊子值150分。']
};
function renderHint(key) {
  const hint=$('hint');
  for(const name of Object.keys(hints)) $(name)?.classList.toggle('suggested',name===key);
  hint.hidden=!key;
  if(!key) {hint.textContent='';return;}
  hint.textContent=say(...hints[key]);
  const button=$(key).getBoundingClientRect();
  const center=button.left+button.width/2;
  const left=Math.min(innerWidth-hint.offsetWidth-6,Math.max(6,center-hint.offsetWidth/2));
  hint.style.left=left+'px';
  hint.style.bottom=(innerHeight-button.top+9)+'px';
  hint.style.setProperty('--tip',(center-left)+'px');
}
window.addEventListener('resize',()=>renderHint(null));
const game = createGame($('stage'), {onHint:renderHint,settings: () => prefs, onPower: renderPower, onHud: renderHud, onEnd: summary});

function notify(message) {
  $('notice').textContent = tr(message);
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('notice').textContent = '', 4500);
}
function showScreen(next) {
  screen = next;
  if (next !== 'play') $(next+'Settings').append($('quickSettings'));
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
    if (resumeAfterDialog) {game.pause();music.pause(prefs);}
    dialog.showModal();
  }
  dialog.classList.toggle('results', results);
  $('close').hidden = results;
  $('panel').innerHTML = '<h2 id="modalTitle">' + title + '</h2>' + html;
  translate($('panel'));
  if (results) $('again')?.focus();
}
function resumeIfNeeded() {
  if (resumeAfterDialog && screen === 'play' && !ended && (!camAbort || camStop)) {game.resume();music.resume(prefs);}
  resumeAfterDialog = false;
}
function closeModal() {
  if (dialog.open) dialog.close();
  resumeIfNeeded();
}
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  for (const input of dialog.querySelectorAll('#code,#secret')) input.value='';
  resumeIfNeeded();
});
dialog.addEventListener('cancel', event => {
  if (ended && dialog.classList.contains('results')) event.preventDefault();
});
$('close').onclick = closeModal;

function home() {
  closeForNavigation();
  disableCamera(); game.stop(); ended = false;
  showScreen('home');
  music.leave(prefs);
}
function updatePlayer() {
  if(screen==='play') return;
  level=current().level;
  roundGoal=scoreTarget(level,current().target);
  const goal = formatGoal(roundGoal);
  guideIntro.textContent=say('Score '+goal+' points in 60 seconds to pass. Bugs speed up as you play and start 2% faster each level.',
    '60 秒内抓虫拿到 '+goal+' 分就能过关。虫子会越跑越快，每过一关，起始速度再提高 2%。');
  $('guideName').textContent=current().nickname || say('Sign in','存档登录');
  document.querySelector('.guide-heading .duration-badge').textContent = say('LEVEL '+level+'  /  60 SECONDS','第 '+level+' 关  /  60 秒');
}
function guide() {
  closeForNavigation();
  disableCamera(); game.stop(); ended = false;
  showScreen('guide');
  game.unlockAudio();
  music.enter(prefs);
  updatePlayer();
  $('guideTitle').setAttribute('tabindex', '-1');
  $('guideTitle').focus();
}
const setup = $('cameraSetup');
function cancelSetup() {
  setup.close();
  guide();
}
setup.oncancel = event => { event.preventDefault(); cancelSetup(); };
$('cancelSetup').onclick = cancelSetup;
$('mouseInstead').onclick = () => { cameraStart = false; start(); };
$('retryCamera').onclick = start;

function start() {
  game.unlockAudio();
  music.enter(prefs);
  setup.close();
  closeForNavigation();
  disableCamera(); game.stop(); ended = false; lastScore = 0;
  $('notice').textContent = '';
  $('rushAlert').hidden = true;
  if (!cameraStart) return beginLevel();
  showScreen('guide');
  $('setupTitle').textContent = tr('Allow camera access');
  $('retryCamera').hidden = true;
  setup.showModal();
  enableCamera(true);
}
function beginLevel() {
  setup.close();
  showScreen('play');
  $('target').textContent = '/ '+formatGoal(roundGoal);
  game.start(level,roundGoal);
}
setupFaces(modal,closeModal);
const profile = setupRecords(modal, closeModal, updatePlayer, guide);
applyLanguage();
let prompted = false;
$('coverStart').onclick = () => {
  game.unlockAudio();
  music.enter(prefs);
  $('coverStart').disabled=true;
  sweep(guide,prefs.reduced,()=>{
    $('coverStart').disabled=false;
    if (screen==='guide' && !prompted && !current().code && !dialog.open) profile();
    prompted=true;
  });
};
$('guideHome').onclick = home;
$('startGame').onclick = () => { cameraStart = false; start(); };
$('startCamera').onclick = () => { cameraStart = true; start(); };
$('back').onclick = home;

function summary(stats) {
  ended = true;
  disableCamera();
  const prior = current().best;
  const best = Math.max(stats.score, prior);

  const goal = formatGoal(roundGoal);
  const passed = finish(level,stats.score,roundGoal);
  const upcoming = nextTarget(level,roundGoal,stats.score);
  const nextGoal = passed ? say('Next target: '+formatGoal(upcoming), '下一关目标：'+formatGoal(upcoming)+' 分') : '';
  modal(cn ? '第 '+level+' 关'+(passed?'通过！':' · 时间到！') : 'Level ' + level + (passed ? ' cleared!' : ' · Time’s up!'), '<p class="result-tally">' + say('Score / '+goal+' needed','本局得分 / 目标 '+goal+' 分') + '</p><strong class="results-score">' +
    stats.score.toLocaleString('en-US') + '</strong>' +
    '<div class="results-board"><dl><dt>Bugs Caught</dt><dd>' + stats.caught +
    '</dd><dt>Cockroaches</dt><dd>' + stats.roach + '</dd><dt>Mosquitoes</dt><dd>' +
    stats.mosquito + '</dd><dt>Best Combo</dt><dd>×' + stats.maxCombo +
    '</dd></dl></div><p class="results-high">' + (stats.score > prior ? say('New High Score! ','新纪录！') : say('High Score: ','最高分：')) +
    best.toLocaleString('en-US') + (passed ? ' · '+nextGoal : '') + '</p><div class="modal-actions">' +
    '<button id="finish" class="small-button">Back to Home</button>' +
    '<button id="again" class="primary-button">' + (passed ? 'Next level · +2% speed' : 'Retry level') + '</button></div>', {freeze: false, results: true});
  $('again').onclick = () => { if (passed) { level++; roundGoal=upcoming; } start(); };
  $('finish').onclick = home;
}

function toggleChannel(channel,volume,id) {
  const enable=$(id).getAttribute('aria-pressed')!=='true';
  if (enable) {
    if(prefs.mute || !prefs.volume) {
      prefs.bgm=false; prefs.effects=false; prefs.mute=false;
      if(!prefs.volume) prefs.volume=defaults.volume;
    }
    if(!prefs[volume]) prefs[volume]=defaults[volume];
  }
  prefs[channel]=enable;
  sync();
}
function toggleSound() { toggleChannel('effects','sfx','sound'); }
$('guideMusic').onclick=$('music').onclick=()=>{
  toggleChannel('bgm','musicVolume','music');
  if (screen === 'home' && prefs.bgm) music.enter(prefs);
};
$('sound').onclick = $('guideSound').onclick = toggleSound;
$('pause').onclick = () => {
  if (ended) return;
  music.pause(prefs);
  modal('Paused', '<p>Take a breather. Your timer is paused.</p><div class="modal-actions">' +
    '<button class="small-button" id="restart">Start Over</button>' +
    '<button class="primary-button" id="resume">Resume Game</button></div>');
  $('resume').onclick = closeModal;
  $('restart').onclick = start;
};
$('help').onclick = () => {
  const goal = formatGoal(roundGoal);
  modal(tr('How to Play'), '<p><strong>Camera:</strong> Open your hand to aim at a bug. Close your whole hand to catch it, then open it for the next catch.</p>' +
    '<p><strong>Mouse:</strong> Click on a bug to catch it, or tap it on a touchscreen. Both controls work during the same round.</p>' +
    '<p>Catch cockroaches for 100 points and faster mosquitoes for 150 points. Score ' + goal + ' in 60 seconds. Bugs speed up during the round. Each new level starts 2% faster.</p>' +
    '<p>Use each power-up once per level. Finish one before using another.</p>' +
    tools.map(([, name, , desc]) => '<p><strong>' + name + '</strong> · ' + desc + '</p>').join('')  +
    '<div class="modal-actions"><button class="primary-button" id="resumeGuide">Resume Game</button></div>');
  if (cn) $('panel').querySelectorAll('p')[2].textContent='蟑螂 100 分，蚊子 150 分。60 秒内拿到 '+goal+' 分即可过关。虫子会越跑越快，每过一关，起始速度再提高 2%。';
  if (level >= SCORE_CONFIG.through && roundGoal < SCORE_CONFIG.ceiling) {
    $('panel').querySelectorAll('p')[2].append(say(
      ' Beat the goal by more to raise the next target. Retrying keeps this target.',
      '超过目标越多，下一关加分越多。重试时目标不变。'));
  }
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
  if (camAbort && !camStop && !dialog.open) game.resume();
  const previous = camAbort;
  camAbort = null;
  previous?.abort();
  camStop?.(); camStop = null;
  cameraHands?.forEach(id => game.lost(id));
  cameraHands = null;
  overlay?.close(); overlay = null;
  $('play').classList.remove('camera');
  $('view').hidden = true;
  $('cam').textContent = tr('Enable Camera');
  $('cam').dataset.state = 'off';
}
async function enableCamera(beforeLevel = false) {
  disableCamera();
  game.pause();
  const controller = camAbort = new AbortController();
  $('cam').textContent = tr('Connecting… Cancel');
  $('cam').dataset.state = 'loading';
  overlay = createHandOverlay($('handLayer'), () => $('view').value);
  const tracked = cameraHands = new Set();
  let lastLoss = 0;
  const current = () => camAbort === controller && !controller.signal.aborted;
  try {
    const stop = await startCamera($('video'), {
      pose(id, hand, popped) {
        if (!current()) return;
        if (!tracked.size && $('notice').textContent.startsWith(say('Hand out of view','暂时看不到你的手'))) $('notice').textContent = '';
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
      status(message) {
        if (!current()) return;
        if (beforeLevel && setup.open) {
          if (message.startsWith('Preparing')) $('setupTitle').textContent = tr('Setting up hand tracking');
          $('setupStatus').textContent = tr(message);
        } else notify(message);
      }
    }, {signal: controller.signal, deviceId: device, sensitivity: prefs.sensitivity});
    if (!current()) { stop(); return; }
    camStop = stop;
    $('cam').textContent = tr('Disable Camera');
    $('cam').dataset.state = 'on';
    $('view').hidden = false;
    if (beforeLevel) {
      beginLevel();
      notify('Camera on. Aim with an open hand, then close it to catch!');
    } else if (!dialog.open) game.resume();
    applyView();
  } catch (error) {
    if (current()) {
      disableCamera();
      if (beforeLevel) {
        $('setupTitle').textContent = tr('Camera couldn’t start');
        $('setupStatus').textContent = tr(!navigator.mediaDevices?.getUserMedia ?
          'Open the downloaded game in Chrome or Edge, outside the preview.' :
          error.name === 'NotAllowedError' ?
          'Allow camera access in your browser and device settings, then try again.' :
          error.name === 'NotFoundError' ? 'Connect a camera, then try again.' :
          'Close other apps using the camera and try again in Chrome or Edge.');
        $('retryCamera').hidden = false;
        return;
      }
      cameraStart = false;
      notify('Camera unavailable. Check permissions, or keep clicking or tapping to play.');
    }
  }
}
$('cam').onclick = () => {
  cameraStart = !camAbort;
  if (cameraStart) enableCamera();
  else { disableCamera(); $('notice').textContent = ''; }
};

const controls = [['volume', 'Master Volume'], ['sfx', 'Sound Effects'], ['bgm', 'Background Music'],
  ['musicVolume', 'Music Volume'], ['sensitivity', 'Gesture Sensitivity'], ['intensity', 'Effect Intensity'],
  ['indicators', 'Hand Indicators'], ['reduced', 'Reduced Motion'], ['mute', 'Mute Audio']];
$('adjust').onclick = () => showSettings(true);
$('settings').onclick = () => showSettings(false);
async function showSettings(quick) {
  const fields = quick ? controls.filter(([key]) => ['volume','musicVolume','sfx','intensity','reduced'].includes(key)) : controls;
  const form = fields.map(([key, label]) => '<label>' + label +
    (typeof prefs[key] === 'boolean' ? '<input data-key="' + key + '" type="checkbox" ' + (prefs[key] ? 'checked' : '') + '>' :
      '<input data-key="' + key + '" type="range" min="0" max="1" step=".05" value="' + prefs[key] + '">') +
    '</label>').join('');
  const gameOptions = '<label>Graphics Quality<select data-key="quality"><option value="high">High</option><option value="low">Low</option></select></label>' +
    '<label>Camera<select id="devices"><option value="">Default camera</option></select></label>';
  const actions = '<button class="small-button" id="full">Fullscreen</button>' +
    '<button class="small-button" id="calibrate">' + (camStop ? 'Recalibrate' : 'Enable Camera') + '</button>';
  modal(quick ? 'Audio and effects' : 'Settings', form + (quick ? '' : gameOptions) +
    '<div class="modal-actions">' + (quick ? '' : actions) +
    '<button class="primary-button" id="doneSettings">Done</button></div>');
  const panel = $('panel');
  if (!quick) panel.querySelector('[data-key=quality]').value = prefs.quality;
  panel.querySelectorAll('[data-key]').forEach(el => el.oninput = () => {
    prefs[el.dataset.key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    if (el.dataset.key === 'sensitivity') camStop?.setSensitivity(prefs.sensitivity);
    sync();
  });
  $('doneSettings').onclick = closeModal;
  if (quick) return;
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
    devices.filter(d => d.kind === 'videoinput' && d.deviceId).forEach((d, i) => select.add(new Option(d.label || say('Camera ','摄像头 ') + (i + 1), d.deviceId)));
    select.value = device;
  } catch {}
}

document.addEventListener('visibilitychange', () => {
  music.sync(prefs);
  if (document.hidden && setup.open) { cancelSetup(); return; }
  if (document.hidden && screen === 'play' && !ended) {
    disableCamera();
    if (!dialog.open) $('pause').click();
  }
});
window.addEventListener('pagehide', ()=>{disableCamera();music.sync(prefs,true);});
window.addEventListener('pageshow', ()=>music.sync(prefs));

