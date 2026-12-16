const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const output=path.join(__dirname,'pinch-tuning');
(async()=>{
await fs.mkdir(output,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:1152,height:768}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 // Substitute only model results in this recording. Actual frame transport, mapping,
 // gesture recognition, contact, game physics, hand drawing and UI remain live.
 await p.route('**/camera-worker.js',r=>r.fulfill({contentType:'application/javascript',body:`
 let result={landmarks:[],handedness:[]};const bus=new BroadcastChannel('qa-hand');
 bus.onmessage=e=>result=e.data;self.onmessage=({data})=>{data.frame?.close();postMessage(data.init?{ready:true}:{result,elapsed:0})};`}));
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:4173/dist/');
 await p.waitForSelector('#coverStart');await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
 const shot=async name=>p.screenshot({path:path.join(output,name+'.png')});
 await shot('home');await p.click('#coverStart');
    await p.click('#guestPlay');await shot('guide');await p.click('#startGame');await p.waitForTimeout(350);await shot('rush');
 const recorder=async(name,actions)=>{
  const sess=await p.context().newCDPSession(p);let frames=[],last=0;
  sess.on('Page.screencastFrame',e=>{sess.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});const t=e.metadata.timestamp;if(t-last>.075){last=t;frames.push({t,img:e.data})}});
  await sess.send('Page.startScreencast',{format:'jpeg',quality:75,maxWidth:880,maxHeight:590,everyNthFrame:4});
  await actions(async name=>{
   const frame=frames.at(-1);if(frame)await fs.writeFile(path.join(output,name+'.jpg'),Buffer.from(frame.img,'base64'));
  });await sess.send('Page.stopScreencast');await sess.detach();
  const encoder=p;
  const result=await encoder.evaluate(async frames=>{
    const images=await Promise.all(frames.map(async f=>{const i=new Image();i.src='data:image/jpeg;base64,'+f.img;await i.decode();return i}));
    const c=document.createElement('canvas');c.width=images[0].width;c.height=images[0].height;const ctx=c.getContext('2d');ctx.drawImage(images[0],0,0);const stream=c.captureStream(24);
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1500000});let chunks=[];recorder.ondataavailable=e=>chunks.push(e.data);
    const done=new Promise(resolve=>recorder.onstop=resolve);recorder.start();const start=performance.now();
    for(let i=0;i<images.length;i++){await new Promise(r=>setTimeout(r,Math.max(0,(frames[i].t-frames[0].t)*1000-(performance.now()-start))));ctx.drawImage(images[i],0,0)}
    recorder.stop();await done;stream.getTracks().forEach(t=>t.stop());return new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks))})
  },frames);await fs.writeFile(path.join(output,name+'.webm'),Buffer.from(result,'base64'));console.log(name,frames.length,'frames');
 };
 await p.click('#cam');await p.waitForSelector('#view:visible');
 const pose=async (phase,center)=>p.evaluate(({phase,center})=>{
   const q=window.qaBus??=new BroadcastChannel('qa-hand');const base=[[0,.095],[-.035,.055],[-.064,.026],[-.085,0],[-.10,-.035],[-.04,0],[-.045,-.047],[-.05,-.084],[-.05,-.11],[0,-.0475],[0,-.095],[0,-.125],[0,-.15],[.03,-.026],[.035,-.075],[.04,-.111],[.04,-.135],[.055,-.005],[.067,-.05],[.073,-.08],[.079,-.105]];
   if(phase>0){base[4]=[-.003,-.11];base[8]=[-.05,-.11]}
   if(phase>1){for(let j of [12,16,20]){base[j][1]=phase===2?-.055:.090;base[j-1][1]=base[j][1]-.019}}
   const video=document.getElementById('video'),box=video.getBoundingClientRect();let source=video.videoWidth/video.videoHeight,ratio=box.width/box.height,sx=Math.max(1,source/ratio),sy=Math.max(1,ratio/source);
   const aimX=(base[4][0]+base[8][0])/2,aimY=(base[4][1]+base[8][1])/2;
   let pts=base.map(([dx,dy])=>({x:.5-(center.x-.5)/sx+dx-aimX,y:.5+(center.y-.5)/sy+dy-aimY,z:0}));
   q.postMessage({landmarks:[pts],handedness:[[{categoryName:'Left'}]]});
 },{phase,center});
 const center=async(i)=>p.locator('.pop-toy').nth(i).evaluate(el=>{const r=el.getBoundingClientRect(),a=document.getElementById('arena').getBoundingClientRect();return {x:(r.x+r.width/2-a.x)/a.width,y:(r.y+r.height/2-a.y)/a.height}});
 await recorder('bug-hand-replay',async snap=>{
  await p.waitForTimeout(2000);
  const c=await center(0);await pose(0,c);await p.waitForTimeout(260);await snap('skeleton-approach');
  await p.waitForTimeout(300);await snap('skeleton');
  const target=await center(0);
  const grabbed=await p.locator('.pop-toy').first().elementHandle();
  await pose(1,target);
  await p.waitForFunction(el=>!el.isConnected,grabbed,{timeout:2600});
  await p.waitForTimeout(220);await shot('pop');await p.waitForTimeout(650);
 });
 await p.click('#back');await p.click('#coverStart');await p.click('#startGame');await p.waitForTimeout(350);await shot('rush');
 await recorder('rush-play',async()=>{
  await p.waitForTimeout(1200);
  await p.locator('[data-bug=roach]').first().click({force:true});await p.waitForTimeout(180);await p.locator('[data-bug=mosquito]').first().click({force:true});
  assert.equal(await p.locator('#score').innerText(),'250');await p.waitForTimeout(1000);
 });
 await p.click('#back');await p.setViewportSize({width:390,height:844});await shot('mobile');await p.click('#coverStart');await p.click('#startGame');await p.waitForTimeout(400);await shot('mobile-rush');assert.deepEqual(errors,[]);console.log('Browser recording complete.');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
