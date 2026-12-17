export let cn = (() => {
  try { return localStorage.getItem('bugs.lang') === 'cn'; } catch { return false; }
})();
export function setLanguage(id) {
  cn = id === 'cn';
  try { localStorage.setItem('bugs.lang', id); } catch {}
}
export const say = (en, zh) => cn ? zh : en;
const translations = {
  'DIY Your Bugs!':'DIY你的虫子！','Give your bugs a familiar face.':'给虫子换上一张熟悉的脸。','Customize':'自定义',
  'Grab bugs in midair':'握拳抓虫','Aim your open hand at a bug on screen. Make a fist to catch it. Open your hand for the next one.':'张开手掌，对准屏幕上的虫子，握拳抓住它。再张开手，准备抓下一只。',
  'Click or tap a bug':'点一下，抓一只','Click a bug with your mouse or tap it with your finger. No camera needed.':'用鼠标点击虫子，或用手指轻点屏幕上的虫子。无需摄像头。',
  'Freeze all bugs for 5 seconds.':'让所有虫子停止移动5秒。','Turn all bugs into mosquitoes for 10 seconds.':'将所有虫子变成蚊子，持续10秒。',
  'Ready':'就绪','Active':'使用中','Catch multiple bugs at once!':'一次抓住多只虫子！',
  'ENTER GAME':'进入游戏','← Back':'← 返回','Sound on':'声音开','Sound off':'声音关',
  'How to Play':'玩法说明','Cockroach':'蟑螂','Mosquito':'蚊子','100 points':'100 分','150 points · Faster!':'150 分 · 飞得更快！',
  'Power-ups · One at a time, once each per level':'每种道具每关限用一次，效果不可叠加',
  'Choose your controls to start':'选择操作方式，开始抓虫',
  'Camera · Live hand tracking':'摄像头 · 实时手势识别','Catch bugs in midair!':'伸出手，隔空抓虫！',
  'Your camera tracks your hand in real time. Aim with an open hand, close it to catch a bug, then open it again.':'摄像头实时识别你的动作。张手瞄准，五指一收抓住虫子，再张手抓下一只！',
  'Mouse · Touchscreen':'鼠标 · 触屏','Click or tap to catch!':'点一下，抓一只！',
  'Click a bug with your mouse or tap it on your screen. Switch to hand tracking anytime.':'用鼠标点击虫子，或直接轻触屏幕。游戏中随时可以开启手势识别。',
  'Camera access is optional. Video is processed on your device.':'可自行选择是否开启摄像头，视频仅在本机处理。',
  'TIME LEFT':'剩余时间','CAUGHT':'已捕获','COMBO':'连击','Pause':'暂停','Exit':'退出','FINAL 10 SECONDS!':'最后 10 秒！',
  'Enable Camera':'开启摄像头','Disable Camera':'关闭摄像头','Connecting… Cancel':'连接中… 点击取消',
  'Hand Overlay':'手势轮廓','Camera View':'摄像画面','Guide':'玩法','Settings':'设置',
  'CAMERA · GRAB':'摄像头 · 隔空抓虫','Allow camera access':'请允许使用摄像头',
  'Your video stays on this device. The timer starts when hand tracking is ready.':'视频仅在本机处理。手势识别准备就绪后才会开始计时。',
  'Back':'返回','Use mouse':'改用鼠标','Try again':'重试',
  'Wide Net':'捕虫网','Next catch':'下次出手','Your next catch scoops up every bug in a quarter of the arena.':'下一次出手，把四分之一屏里的虫子一网打尽！',
  'Freeze':'冰冻','5s':'5 秒','Stop all bugs for 5 seconds.':'让所有虫子定在原地 5 秒。',
  'Swarm':'蚊群','10s':'10 秒','Turn every bug into a mosquito for 10 seconds.':'所有虫子变成高分蚊子，持续 10 秒。',
  'Aim now!':'瞄准中','Used':'已使用','Locked':'暂时锁定',
  'Bugs Caught':'捕虫总数','Cockroaches':'蟑螂','Mosquitoes':'蚊子','Best Combo':'最高连击',
  'Back to Home':'返回首页','Next level · +2% speed':'下一关 · 速度提升 2%','Retry level':'重试本关',
  'Paused':'已暂停','Take a breather. Your timer is paused.':'休息一下吧，倒计时已暂停。','Start Over':'重玩本关','Resume Game':'继续游戏',
  'Camera:':'手势操作','Open your hand to aim at a bug. Close your whole hand to catch it, then open it for the next catch.':'张开手掌对准虫子，五指一起收拢，再张开手抓下一只。',
  'Mouse:':'点击操作','Click on a bug to catch it, or tap it on a touchscreen. Both controls work during the same round.':'点击或轻触虫子即可捕捉，也可以同时使用手势。',
  'Use each power-up once per level. Finish one before using another.':'每种道具每关限用一次，效果结束后才能使用其他道具。',
  'Hand out of view. Show an open palm to return.':'暂时看不到你的手，请在镜头前张开手掌。',
  'Camera on. Aim with an open hand, then close it to catch!':'张开手对准虫子，五指一收就能抓住它！',
  'Setting up hand tracking':'正在启动手势识别','Camera couldn’t start':'摄像头启动失败',
  'Open the downloaded game in Chrome or Edge, outside the preview.':'请用 Chrome 或 Edge 打开游戏链接。',
  'Allow camera access in your browser and device settings, then try again.':'请在浏览器和系统设置中允许使用摄像头，然后重试。',
  'Connect a camera, then try again.':'请连接摄像头后重试。','Close other apps using the camera and try again in Chrome or Edge.':'请关闭占用摄像头的应用，再用 Chrome 或 Edge 重试。',
  'Camera unavailable. Check permissions, or keep clicking or tapping to play.':'无法使用摄像头，请检查权限或继续点按抓虫。',
  'Master Volume':'总音量','Sound Effects':'音效','Background Music':'背景音乐','Music Volume':'音乐音量','Gesture Sensitivity':'手势灵敏度',
  'Effect Intensity':'特效强度','Hand Indicators':'显示手势指示','Reduced Motion':'减少动态效果','Mute Audio':'静音',
  'Graphics Quality':'画质','High':'高','Low':'低','Camera':'摄像头','Default camera':'默认摄像头','Fullscreen':'全屏',
  'Recalibrate':'重新校准','Done':'完成','Fullscreen is unavailable in this browser.':'当前浏览器无法开启全屏。',
  'Calibration: open your hand and spread your fingers.':'校准中，请张开手掌，五指自然分开。',
  'Allow camera access to play with your hands.':'请在浏览器中允许使用摄像头，体验隔空抓虫。',
  'Preparing local hand tracking…':'正在本机加载手势识别…','Camera disconnected. Mouse and touch are ready.':'摄像头已断开，可继续点按抓虫。',
  'Calibration: gently close your whole hand.':'校准中，请将五指一起收拢。',
  'Hand calibrated. Ready to play!':'校准完成，可以开始抓虫了！',
  'Using the default range. Try calibration again any time.':'正在使用默认范围，随时可以重新校准。',
  'Hand tracking stopped. Mouse and touch are ready.':'手势识别已停止，可继续点按抓虫。',
  'Game navigation':'游戏导航','Bug scoring':'虫子分值','60-second bug challenge':'60 秒灭虫挑战','Game stats':'本关战绩',
  'Catch the bugs':'抓虫区域','Hand display':'手势显示方式','Power-ups':'道具','Close dialog':'关闭弹窗','Bye Bye Bugs home':'灭虫公司首页',
  'Audio and effects':'声音与特效','My records':'我的战绩','Leaderboard':'排行榜','Guest':'游客','Language':'语言'
};
export const tr = value => cn && Object.hasOwn(translations, value) ? translations[value] : value;
// Bind static text once, before inserting player names and other dynamic data.
// Keep original wording because different English strings can translate identically.
export function bindTranslations(root) {
  const labels = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const original = node.nodeValue;
    const key = original.trim();
    if (Object.hasOwn(translations, key)) {
      labels.push(() => { node.nodeValue = original.replace(key, tr(key)); });
    }
  }
  for (const el of root.querySelectorAll('[aria-label]')) {
    const label = el.getAttribute('aria-label');
    labels.push(() => el.setAttribute('aria-label', tr(label)));
  }
  return () => labels.forEach(apply => apply());
}
export function translate(root) {
  if (cn) bindTranslations(root)();
}
