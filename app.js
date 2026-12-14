import { names, toy, getCustomCharacter, setCustomCharacter, roachToy } from './toys.js';
import {mountCustomCharacterEditor} from './custom-character.js';
import { createGame } from './game.js';
import {createHandOverlay} from './hand-overlay.js';
import { startCamera } from './camera.js';

const $ = id => document.getElementById(id);
const paths = {
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.2c-1.3.7-1.5 1.1-1.5 2.2m0 2.8v.1"/>',
 settings:'<path d="m10 3 4 0 .8 2.5 2 .9 2.4-.6 2 3.5-1.8 1.8v2.2l1.8 1.8-2 3.5-2.4-.6-2 .9-.8 2.3h-4l-.8-2.3-2-.9-2.4.6-2-3.5 1.8-1.8v-2.2L2.8 9.3l2-3.5 2.4.6 2-.9Z"/><circle cx="12" cy="12" r="3"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3Zm12-1q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m0-6-6 6"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 bolt:'<path fill="#ffbd4f" d="m14 1-11 13 7 .5-1 8L22 9l-8-.5Z"/>',
 flower:'<path fill="#fcf4c4" d="M12 6C10-2 3 2 6 8c-8-1-7 7 0 7-4 7 4 10 6 3 3 7 10 3 6-3 8 0 8-8 0-7 3-6-4-10-6-2Z"/><circle fill="#ffb66e" cx="12" cy="12" r="3"/>'};
function icon(name){return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const defaults={volume:.65,sfx:1,musicVolume:.4,intensity:.8,quality:'high',mute:false,music:false,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,indicators:true,handView:'skeleton',sensitivity:.5};
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
const prefs={...defaults,...read('pop.preferences',{})};
const savedFavorite=read('pop.favorite',1);
let favorite=Number.isInteger(savedFavorite)&&savedFavorite>=0&&savedFavorite<8?savedFavorite:1;
function sync(){document.body.classList.toggle('reduced',prefs.reduced);$('sound').innerHTML=icon(prefs.mute?'mute':'sound');$('sound').setAttribute('aria-label',prefs.mute?'Enable sound':'Mute sound');$('handLayer').hidden=!prefs.indicators;$('homeSound').setAttribute('aria-pressed',String(prefs.mute));save('pop.preferences',prefs)}
sync();
let theme='cute';
$('roachPreview').innerHTML=roachToy(0)+roachToy(1)+'<span class="tile-sticker">Gotcha!</span>';
let mode='',ended=false,camStop,camAbort,device='',cameraView=false,resumeAfter=false,timer;
let lastScore=-1;
function renderHud({score,time,combo,pops}){
 if(mode!=='rush'){$('stats').textContent=pops+(theme==='roach'?' caught':' popped');return;}
 const hud=$('stats');
 if(!hud.querySelector('.countdown'))hud.innerHTML='<span class="countdown"></span><span class="points"></span><span class="streak"></span>';
 const seconds=Math.ceil(time);
 hud.querySelector('.countdown').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 hud.querySelector('.points').textContent=score+' pts';
 hud.querySelector('.streak').textContent=combo>1?'×'+combo:'';
 if(score>lastScore && lastScore>=0 && !prefs.reduced)hud.querySelector('.points').animate([{transform:'scale(1.18) rotate(-3deg)'},{transform:'scale(1)'}],{duration:240});
 lastScore=score;
}
const game=createGame($('stage'),{settings:()=>prefs,onHud:renderHud,onEnd:summary});
function notify(message){$('notice').textContent=message;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',4500)}
function modal(title,html,freeze=true){if(!dialog.open){resumeAfter=!!mode&&!ended&&freeze;if(resumeAfter)game.pause();dialog.showModal()}$('panel').innerHTML='<h2>'+title+'</h2>'+html}
const dialog=$('dialog');
let disposeCustomEditor;
dialog.addEventListener('close',()=>{disposeCustomEditor?.();disposeCustomEditor=null;dialog.classList.remove('results');if(resumeAfter&&mode&&!ended)game.resume();resumeAfter=false});
$('close').onclick=()=>dialog.close();
function summary(s){
 ended=true;disableCamera();
 const bestKey=theme==='roach'?'pop.best.roach':'pop.best';
 const prior=read(bestKey,0),best=Math.max(s.score,prior);
 save(bestKey,best);dialog.classList.add('results');
 modal('Round complete','<strong class="results-score">'+s.score.toLocaleString()+'</strong>'+
   '<dl><dt>'+(theme==='roach'?'Total catches':'Total pops')+'</dt><dd>'+s.pops+'</dd><dt>Best combo</dt><dd>×'+s.maxCombo+
   '</dd>'+(theme==='roach'?'':'<dt>MEGA pops</dt><dd>'+s.megaPops+'</dd>')+'</dl><p class="results-best">'+
   (s.score>prior?'New record! ':'Personal best ') +best.toLocaleString()+'</p>'+
   '<div class="results-actions"><button id="finish" class="results-home">⌂ Home</button><button id="again" class="results-retry">↻ Play again</button></div>',false);
 const board=document.createElement('div');board.className='results-board';
 board.append(...$('panel').childNodes);$('panel').append(board);
 $('again').onclick=()=>start('rush');$('finish').onclick=home;
}
function start(next,nextTheme=theme){
 theme=nextTheme;document.body.dataset.theme=theme;
 $('themeSwitch').textContent=theme==='roach'?'Roach Patrol':'Squishy Friends';
 $('playHint').textContent=theme==='roach'?'Aim and pinch a roach! · Or click or tap':'Aim and pinch a squishy · Or click or tap';
 if(dialog.open)dialog.close();
 dialog.classList.remove('results');resumeAfter=false;disableCamera();game.stop();
 lastScore=-1;mode=next;document.body.dataset.mode=next;ended=false;
 $('home').hidden=true;$('themes').hidden=true;$('roster').hidden=true;$('play').hidden=false;
 $('stats').textContent='';$('modeName').value=next;
 game.start(mode,favorite,theme);
}
function home(){
 delete document.body.dataset.mode;mode='';ended=false;resumeAfter=false;
 if(dialog.open)dialog.close();
 dialog.classList.remove('results');disableCamera();game.stop();
 $('play').hidden=true;$('themes').hidden=true;$('roster').hidden=true;$('home').hidden=false;
}
function chooseTheme(){
 home();$('home').hidden=true;$('themes').hidden=false;
}
function roster(){
 home();$('home').hidden=true;$('roster').hidden=false;
  renderRoster();
}
function renderRoster(){
  const base=names.slice(0,8).map((name,i)=>'<button class="toy-card" data-index="'+i+'" aria-pressed="'+(favorite===i)+'">'+toy(i)+'<b>'+name+'</b></button>').join('');
  const custom=getCustomCharacter();
  const art=custom?toy(8):'<span class="custom-upload-art"><strong>＋</strong><small>JPG · PNG · WebP</small></span>';
  $('toyGrid').innerHTML=base+'<div class="custom-card-wrap"><button class="toy-card custom-card" data-index="8" aria-pressed="'+(favorite===8)+'">'+art+'<b>'+(custom?custom.name:'Create Your Own')+'</b></button><button class="custom-edit" data-custom-edit>'+(custom?'更换照片':'上传照片')+'</button></div>';
}
function editCustomCharacter(){
  const existing=getCustomCharacter();
  modal('Create Your Own Character','<div id="customEditor"></div>');
  disposeCustomEditor?.();
  disposeCustomEditor=mountCustomCharacterEditor($('customEditor'),{initial:existing,onStatus:notify,onSave:character=>{
    setCustomCharacter(character);favorite=8;dialog.close();renderRoster();notify('自定义角色已准备好，可以开始游戏。');
  }});
}
$('toyGrid').onclick=e=>{
 if(e.target.closest('[data-custom-edit]')){editCustomCharacter();return;}
 const card=e.target.closest('.toy-card');if(!card)return;
 if(+card.dataset.index===8&&!getCustomCharacter()){editCustomCharacter();return;}
 favorite=+card.dataset.index;if(favorite<8)save('pop.favorite',favorite);
 for(const button of $('toyGrid').querySelectorAll('.toy-card'))button.setAttribute('aria-pressed',String(+button.dataset.index===favorite));
};
document.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>start(b.dataset.play,b.dataset.theme||theme));
$('themeSwitch').onclick=chooseTheme;
$('themesHome').onclick=$('back').onclick=$('brand').onclick=$('rosterHome').onclick=home;
$('rosterStart').onclick=$('rosterPlay').onclick=()=>start('zen','cute');
$('rosterCollection').onclick=()=>{$('toyGrid').querySelector('.toy-card').focus();};
$('collection').onclick=chooseTheme;
$('meetSquishies').onclick=roster;
$('modeName').onchange=e=>start(e.target.value);
$('sound').onclick=$('homeSound').onclick=()=>{prefs.mute=!prefs.mute;sync()};
$('homeHelp').onclick=()=>$('help').click();
$('homeSettings').onclick=()=>$('settings').click();
$('cameraStart').onclick=()=>{start('zen','cute');enableCamera()};
$('pause').onclick=()=>{if(ended){start(mode);return}modal('Taking a breather?', '<button class="action" id="resume">Resume play</button><button class="action" id="restart">Start over</button>');$('resume').onclick=()=>dialog.close();$('restart').onclick=()=>start(mode)};
$('help').onclick=()=>modal('How to play','<p>Select Play on the home screen, choose a theme, then select Enable camera. Move your hand over a character and bring your thumb and index finger together. Release your fingers before your next pinch.</p><p>You can also click, tap, or focus a character and press Enter. Choose Free play to relax, or try the 60-second challenge.</p><button class="action" id="try">Try free play</button>');
$('panel').addEventListener('click',e=>{if(e.target.id==='try')start('zen')});
let overlay;
const views={skeleton:'Hand Skeleton',camera:'Camera View'};
const viewSelect=document.createElement('select');
viewSelect.id='view';viewSelect.setAttribute('aria-label','Hand display');viewSelect.hidden=true;
viewSelect.style.cssText='font:inherit;font-weight:650;color:inherit;border:1px solid #9c85af;background:#fff9f1;border-radius:1rem;padding:.45rem .6rem;pointer-events:auto';
Object.entries(views).forEach(([key,label])=>viewSelect.add(new Option(label,key)));
$('view').replaceWith(viewSelect);
function applyView(){
  viewSelect.value=prefs.handView in views?prefs.handView:'skeleton';
  cameraView=viewSelect.value==='camera';
  $('play').classList.toggle('camera',cameraView);overlay?.redraw();
}
viewSelect.onchange=()=>{prefs.handView=viewSelect.value;applyView();sync()};
function disableCamera(){
  camAbort?.abort();camAbort=null;camStop?.();camStop=null;
  overlay?.close();overlay=null;cameraView=false;
  $('play').classList.remove('camera');viewSelect.hidden=true;
  $('cam').textContent='Enable camera · Pinch to play';$('cam').dataset.state='off';
}
async function enableCamera(){
  disableCamera();const controller=camAbort=new AbortController();
  $('cam').textContent='Connecting camera · Cancel';$('cam').dataset.state='loading';$('video').style.objectFit='cover';
  overlay=createHandOverlay($('handLayer'),()=>viewSelect.value);
  let tracked=new Set(), lastLoss=0;
  try{
    const stop=await startCamera($('video'),{
      pose(id,hand,popped){if(!tracked.size&&$('notice').textContent.startsWith('Hand out of view'))$('notice').textContent='';tracked.add(id);overlay?.update(id,hand,popped)},
      move:(...point)=>{if(!dialog.open)return game.move(...point)},
      pinch:(...point)=>{if(!dialog.open)return game.pinch(...point)},
      lost(id){overlay?.lost(id);game.lost(id);tracked.delete(id);
        if(!tracked.size&&!controller.signal.aborted&&performance.now()-lastLoss>2500){
          lastLoss=performance.now();notify('Hand out of view · Show an open palm to return.');
        }
      },stopped:disableCamera,status:notify
    },{signal:controller.signal,deviceId:device,sensitivity:prefs.sensitivity});
    if(controller.signal.aborted){stop();return}
    camStop=stop;$('cam').textContent='Camera on · Stop';$('cam').dataset.state='on';viewSelect.hidden=false;applyView();
  }catch(err){if(!controller.signal.aborted){disableCamera();notify('Camera unavailable. Check permissions, or click, tap, or press Enter to play.')}}
}
$('cam').onclick=()=>camAbort?disableCamera():enableCamera();
const controls=[['volume','Master volume'],['sfx','Sound effects'],['music','Background music'],['musicVolume','Music volume'],['sensitivity','Gesture sensitivity'],['intensity','Effect intensity'],['indicators','Hand indicators'],['reduced','Reduced motion'],['mute','Mute audio']];
$('settings').onclick=async()=>{modal('Settings',controls.map(([key,label])=>'<label>'+label+(typeof prefs[key]==='boolean'?'<input data-key="'+key+'" type="checkbox" '+(prefs[key]?'checked':'')+'>':'<input data-key="'+key+'" type="range" min="0" max="1" step=".05" value="'+prefs[key]+'">')+'</label>').join('')+'<label>Graphics quality<select data-key="quality"><option>high</option><option>low</option></select></label>'+(mode?'<label>Camera<select id="devices"><option value="">Default camera</option></select></label><button class="action" id="calibrate">'+(camStop?'Recalibrate':'Enable camera')+'</button>':'')+'<button class="action" id="full">Fullscreen</button>');
let panel=$('panel');panel.querySelector('[data-key=quality]').value=prefs.quality;panel.querySelectorAll('[data-key]').forEach(el=>el.oninput=()=>{prefs[el.dataset.key]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;if(el.dataset.key==='sensitivity')camStop?.setSensitivity(prefs.sensitivity);sync()});$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Fullscreen is unavailable in this browser.')}};if($('devices')){let select=$('devices');select.onchange=()=>{device=select.value;if(camStop){dialog.close();enableCamera()}};$('calibrate').onclick=()=>{dialog.close();if(camStop)camStop.calibrate();else enableCamera()};try{let list=await navigator.mediaDevices.enumerateDevices();list.filter(d=>d.kind==='videoinput'&&d.deviceId).forEach((d,i)=>select.add(new Option(d.label||'Camera '+(i+1),d.deviceId)));select.value=device}catch{}}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){disableCamera();if(mode&&!ended&&!dialog.open)$('pause').click()}});window.addEventListener('pagehide',disableCamera);
