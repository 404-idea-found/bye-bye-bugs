import {scoreTarget, nextTarget, SCORE_CONFIG} from './difficulty.js';
import {validCode, legacyCode, validName, rankOf, betterRank} from './save-code.js';
import {say} from './language.js';
const key = 'bugs.save.v1', sessionKey='bugs.player.v2', returning='bugs.returning';
const $ = id => document.getElementById(id);
export function progress(record, level, score, goal = scoreTarget(level, record.target)) {
  const advanced = score >= goal && level >= record.level;
  const next = {...record, ...betterRank(record,{rankLevel:level,rankScore:score}),
    level: advanced ? level+1 : record.level, best: Math.max(record.best, score)};
  if (advanced && level >= SCORE_CONFIG.through) next.target = nextTarget(level,goal,score);
  return next;
}
const empty = () => ({nickname:'', code:'', level:1, best:0});
function readSave() {
  try {
    return JSON.parse(sessionStorage.getItem(sessionKey)) ?? JSON.parse(localStorage.getItem(key)) ?? {...empty(), best:Number(localStorage.getItem('byeByeBugs.best')) || 0};
  } catch { return empty(); }
}
let record = readSave();
let offline = false, temporary = false, onChange=()=>{};
function knownPlayer() {
  try { return !!localStorage.getItem(returning); } catch { return false; }
}
export const current = () => record;
function persist() {
  try {
    // The private eight-character key belongs only to this tab. Keep guest saves separate.
    if (record.code) sessionStorage.setItem(sessionKey, JSON.stringify(record));
    else localStorage.setItem(key,JSON.stringify(record));
    temporary = false;
  } catch { temporary = true; }
  displayRecord();
}
export function displayRecord() {
  onChange();
  $('playerName').textContent = record.nickname || say('Save','存档');
  $('savedLevel').textContent = say('Lv. '+record.level,'第 '+record.level+' 关');
  $('recordNote').textContent = temporary ? say('Storage unavailable. Session only.','浏览器存储不可用，仅本次有效。') :
    offline ? say('Sync pending · Keep this tab open','等待同步，请先别关闭此页面') : '';
}
async function api(payload) {
  const response = await fetch('/api/players', {
    method:payload?'POST':'GET',cache:'no-store',keepalive:true,signal:AbortSignal.timeout(8500),
    ...(payload ? {headers:{'content-type':'application/json'},body:JSON.stringify(payload)} : {})
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
async function sync() {
  const {code, level, best} = record;
  if (!code) return;
  try {
    const remote = await api({action:'save',code,level,best,target:record.target,...rankOf(record)});
    if(record.code!==code) return;
    record = {...record,...betterRank(record,remote),
      target: remote.level >= record.level ? remote.target : record.target,
      best:Math.max(record.best,remote.best),level:Math.max(record.level,remote.level)};
    offline=false;
    persist();
  } catch { if(record.code===code) { offline=true; displayRecord(); } }
}
export function finish(level, score, goal) {
  record = progress(record,level,score,goal);
  persist();
  sync();
  return score >= goal;
}
export function setupRecords(modal, close, update, enterGuide) {
  onChange=update;
  const error = () => say('Could not connect. Try again.','暂时无法连接，请稍后重试。');
  function signIn(create=!knownPlayer()) {
    const codeTitle=say('Private save code','私人存档码');
    const requirement=say('Use 8 characters with letters and numbers. Case matters.','正好 8 位，字母和数字都要有，区分大小写。');
    modal(say('Player profile','玩家档案'), `
      <div class="account-tabs">
        <button id="registerTab" aria-pressed="${create}">${say('New player','创建存档')}</button>
        <button id="loginTab" aria-pressed="${!create}">${say('Sign in','存档登录')}</button>
      </div>
      <form id="account" novalidate>
        ${create ? `<label for="nickname">${say('Nickname','昵称')}</label>
        <input id="nickname" maxlength="12" autocomplete="off" placeholder="${say('Choose a name for the leaderboard','给自己取个上榜的名字')}">` : ''}
        <label for="code">${codeTitle}</label>
        <div class="code-wrap"><input id="code" type="password" maxlength="${create?8:32}" autocomplete="${create?'new-password':'current-password'}" autocapitalize="none" spellcheck="false" placeholder="${create?say('8 characters','设置 8 位存档码'):say('Enter your save code','输入你的存档码')}">
        <button type="button" id="peek">${say('Show','显示')}</button></div>
        <small>${create?requirement:say('Enter your 8-character save code to continue.','输入 8 位存档码即可续玩。')}</small>
        <p class="account-note">${create?say('Keep your code private. You’ll need it to sign in again. Your nickname, level and best score will be public.','请记好存档码，下次登录只需输入它。排行榜会公开昵称、关卡和最高分。'):say('Your guest progress stays in this browser.','登录后从最高已解锁关卡继续，游客进度仍保留在本机。')}</p>
        <p id="recordError" role="status"></p>
        <button class="primary-button" id="accountSubmit">${create?say('Create & continue','创建并继续'):say('Sign in & continue','登录并继续')}</button>
      </form>
      <button type="button" id="guestPlay">${say('Play as a guest','以游客模式游玩')}</button>`);
    const form=$('account'), field=$('code'), note=$('recordError');
    $('registerTab').onclick=()=>{if(!create) signIn(true);};
    $('loginTab').onclick=()=>{if(create) signIn(false);};
    $('guestPlay').onclick=close;
    $('peek').onclick=()=>{
      field.type=field.type==='password'?'text':'password';
      $('peek').textContent=field.type==='password'?say('Show','显示'):say('Hide','隐藏');
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      const code=field.value.trim(), nickname=$('nickname')?.value.trim();
      if (create && !validName(nickname)) {
        note.textContent=say('Choose a nickname using letters, numbers, spaces, - or _.','请输入昵称，可用汉字、字母、数字、空格、短横线或下划线。'); return;
      }
      if (!validCode(code) && (create || !legacyCode(code))) {note.textContent=requirement;return;}
      if (create && nickname.toLowerCase().includes(code.toLowerCase())) {
        note.textContent=say('Keep your code out of your nickname.','昵称是公开的，请别把存档码写进昵称里。');return;
      }
      const submit=$('accountSubmit');
      if(submit.disabled) return;
      const controls=form.closest('#panel').querySelectorAll('button,input');
      controls.forEach(el=>el.disabled=true);
      note.textContent=say('Connecting…','正在连接…');
      try {
        const result=await api(create ? {action:'create',nickname,code,level:record.level,best:record.best,target:record.target,...rankOf(record)} : {action:'load',code});
        if(!form.isConnected || !$('dialog').open) return;
        record={...result,code}; offline=false;
        try {localStorage.setItem(returning,'1');} catch {}
        field.value='';persist();close();
      } catch(e) {
        note.textContent=e.message==='409'?say('This code is taken. Choose another one.','这个存档码已被使用，请换一个。'):
          e.message==='429'?say('Too many attempts. Try in 5 minutes.','操作过于频繁，请 5 分钟后重试。'):
          e.message==='404'&&!create?say('Code not found. Check the spelling and case.','未找到存档，请检查存档码和大小写。'):error();
      } finally {controls.forEach(el=>el.disabled=false);}
    };
  }
  function profile() {
    if (!record.code) {
      if ($('guide').hidden) enterGuide();
      return signIn();
    }
    modal(say('My records','我的战绩'), `
      <div class="record-card">
        <strong id="who"></strong>
        <div>${say('Highest level','已解锁关卡')} <b>${record.level}</b></div>
        <div>${say('Best score','单局最高分')} <b>${record.best.toLocaleString()}</b></div>
      </div>
      <p>${say('Keep your code private. Anyone who knows it can access this save.','请妥善保管私人存档码，知道存档码的人都可以登录。')}</p>
      <button id="reveal" class="small-button">${say('Show save code','查看存档码')}</button>
      <div id="privateCode" hidden><input readonly type="password" id="secret" aria-label="${say('Save code','私人存档码')}">
      <button class="small-button" id="copyCode">${say('Copy','复制')}</button></div>
      <p id="recordError" role="status"></p>
      <div class="modal-actions">
        <button id="signOut" class="small-button">${say('Sign out','退出登录')}</button>
        <button id="doneProfile" class="primary-button">${say('Done','完成')}</button>
      </div>`);
    $('who').textContent=record.nickname;
    $('doneProfile').onclick=close;
    const note=$('recordError'), signOut=$('signOut');
    const pending=say('Sync pending. Reconnect before signing out.','进度尚未同步，请联网后再退出。');
    if(offline) note.textContent=pending;
    $('reveal').onclick=()=>{
      $('privateCode').hidden=false; $('reveal').hidden=true;
      $('secret').type='text'; $('secret').value=record.code;
    };
    $('copyCode').onclick=async()=>{
      $('secret').select();
      try { await navigator.clipboard.writeText(record.code); $('copyCode').textContent=say('Copied','已复制'); }
      catch {note.textContent=say('Copy the selected code manually.','请手动复制已选中的存档码。');}
    };
    signOut.onclick=async()=>{
      if (!signOut.dataset.ready) {
        signOut.dataset.ready='yes';
        signOut.textContent=say('Code saved · Sign out','已记好存档码，确认退出');return;
      }
      signOut.disabled=true;
      await sync();
      if (!signOut.isConnected || !$('dialog').open) return;
      if (offline) {note.textContent=pending;signOut.disabled=false;return;}
      try {
        sessionStorage.removeItem(sessionKey);
        if (legacyCode(record.code) && JSON.parse(localStorage.getItem(key))?.code===record.code) localStorage.setItem(key,JSON.stringify(empty()));
      } catch {}
      record=readSave();displayRecord();profile();
    };
  }
  async function leaderboard() {
    modal(say('Leaderboard','战绩排行榜'),`
      <p>${say('Top 20 by highest level played to the end. Ties go to the best score on that level.','前 20 名按打完的最高关卡排名。同一关，比这一关的最高分。')}</p>
      <div id="rankings">${say('Loading…','加载中…')}</div>
      <div class="modal-actions"><button class="primary-button" id="openProfile">${say('My records','我的战绩')}</button></div>`);
    $('openProfile').onclick=profile;
    const box=$('rankings');
    try {
      const rows=await api();
      box.textContent=rows.length?'':say('No scores yet. Choose a nickname and finish a round to claim the first spot!','还没有战绩。取个昵称，完成一局，抢先登榜吧！');
      rows.forEach((row,i)=>{
        const line=document.createElement('div');
        line.className='rank-line';
        for(const value of [i+1,row.nickname,say('Lv. '+row.rankLevel,'第 '+row.rankLevel+' 关'),row.rankScore.toLocaleString()]){
          const cell=document.createElement('span');
          cell.textContent=value; line.append(cell);
        }
        box.append(line);
      });
    } catch {box.textContent=error();}
  }
  $('profile').onclick=profile;
  $('guideProfile').onclick=()=> record.code ? profile() : signIn(false);
  $('board').onclick=leaderboard;
  displayRecord();
  window.addEventListener('online',sync);
  sync();
  return profile;
}
