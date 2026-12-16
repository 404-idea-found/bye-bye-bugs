import test from 'node:test';
import assert from 'node:assert/strict';
import {createTracker,mapCover,measure} from '../camera.js';
const hand=(x,pinch=.8,curl=0,label='Left')=>({x,y:.5,pinch,curl,label});
function setup(){
  const events=[];
  const cb=Object.fromEntries(['move','pinch','lost'].map(k=>[k,(...args)=>{events.push([k,...args]);return true;}]));
  return {events,...createTracker(cb)};
}
test('pinch fires on closure once, even when kept closed over another toy',()=>{
  const {events,update}=setup();
  [hand(.5),hand(.51,.31),hand(.61,.22),hand(.61,.36),hand(.61),hand(.61,.26)].forEach((h,i)=>update([h],32*i));
  assert.deepEqual(events.filter(e=>e[0]==='pinch').map(e=>e[2]),[.51,.61]);
});
test('crossing hands retain handedness despite reordered detections',()=>{
  const {events,update}=setup();
  update([hand(.39),hand(.61,.9,0,'Right')],0);
  update([hand(.42,.2,.1,'Right'),hand(.57,.2,.1)],35);
  assert.deepEqual(events.filter(e=>e[0]==='pinch').map(e=>[e[1],e[2]]),[['hand-2',.42],['hand-1',.57]]);
});
test('occlusion and discontinuities cancel anchors, closed reacquisition is inert',()=>{
  const {events,update}=setup();
  update([hand(.1)],0);update([hand(.1,.2)],32);update([],64);update([hand(.9,.2,.9)],128);update([hand(.15,.3,.9)],160);
  assert.equal(events.filter(e=>e[0]==='lost').length,2);
  assert.equal(events.filter(e=>e[0]==='pinch').length,1);
});
test('landmarks retain pressure across scale and cover mapping stays centred',()=>{
  const p=Array.from({length:21},(_,i)=>({x:.2+.005*i,y:.4-.006*i}));
  const a=measure(p,1.4), b=measure(p.map(q=>({x:q.x*2,y:q.y*2})),1.4);
  assert.equal(a.pinch,b.pinch);assert.equal(a.curl,b.curl);
  assert.equal(mapCover({x:.5,y:.5},4/3,9/16).x,.5);
  assert.equal(mapCover({x:.9,y:.5},4/3,9/16).x,1);
});
test('landmark replay feeds mirrored palm, joints and a single pinch through the live mapping',async()=>{
  const {mapLandmarks}=await import('../camera.js');
  const handPoints=(stage)=>{
    let p=Array.from({length:21},()=>({x:.6,y:.5}));
    p[0]={x:.6,y:.64};p[9]={x:.6,y:.50};
    p[5]={x:.55,y:.51};p[17]={x:.65,y:.52};
    p[8]={x:.55,y:.40};p[4]={x:stage===0?.67:.56,y:.40};
    for(const i of [12,16,20])p[i]={x:.6,y:[.36,.36,.46,.55][stage]};
    return p;
  };
  const {events,update}=setup();
  for(let stage=0;stage<4;stage++){
    const h=mapLandmarks({landmarks:[handPoints(stage)],handedness:[[{categoryName:'Left'}]]},1,1);
    assert.ok(Math.abs(h[0].x-.4)<1e-6);assert.equal(h[0].points.length,21);
    update(h,stage*50);
  }
  assert.equal(events.filter(e=>e[0]==='pinch').length,1);
});
test('a delayed frame defers pinch until tracking resumes',()=>{
  const {events,update}=setup();
  update([hand(.5)],0);
  update([hand(.51,.22)],300);
  assert.equal(events.filter(e=>e[0]==='pinch').length,0);
  update([hand(.51,.22)],333);
  assert.equal(events.filter(e=>e[0]==='pinch').length,1);
});

test('small open and close movements work with the other fingers curled',()=>{
  const {events,update}=setup();
  update([hand(.5,.62,.9)],0);
  update([hand(.5,.45,.9)],33);
  update([hand(.51,.61,.9)],66);
  update([hand(.52,.46,.9)],99);
  assert.equal(events.filter(e=>e[0]==='pinch').length,2);
});
test('a near miss can connect shortly after closure, but a closed hand cannot pop twice',()=>{
  let ready=false,hits=0;
  const tracker=createTracker({move(){},lost(){},pinch(){if(!ready)return false;hits++;return true;}});
  tracker.update([hand(.5,.65)],0);
  tracker.update([hand(.5,.44)],33);
  ready=true;
  tracker.update([hand(.51,.43)],99);
  tracker.update([hand(.52,.42)],132);
  assert.equal(hits,1);
  ready=false;
  tracker.update([hand(.5,.65)],166);
  tracker.update([hand(.5,.44)],200);
  ready=true;
  tracker.update([hand(.52,.42)],370);
  assert.equal(hits,1);
});
test('calibration supports a narrower comfortable pinch range',()=>{
  const {events,update,calibrateRange}=setup();
  assert.equal(calibrateRange(.55,.33),true);
  update([hand(.5,.54)],0);
  update([hand(.5,.44)],33);
  assert.equal(events.filter(e=>e[0]==='pinch').length,1);
});

test('a whole-hand grab catches once even with separated thumb and index, then rearms on release',()=>{
  const {events,update}=setup();
  function frame(n) {
    const p=Array.from({length:21},()=>({x:.5,y:.55}));
    p[0]={x:.5,y:.72};
    p[4]={x:.27,y:.51};
    [8,12,16,20].forEach((tip,i)=>{
      p[tip-2]={x:.48+i*.03,y:.48};
      p[tip]={x:.48+i*.03,y:i<n?.60:.36};
    });
    const measured=measure(p);
    assert.ok(measured.pinch>.59);
    assert.equal(measured.folded,n);
    return measured;
  }
  [0,2,4,4,3,2,3,0,4].forEach((n,i)=>update([frame(n)],33*i));
  assert.equal(events.filter(e=>e[0]==='pinch').length,2);
});

test('changing targets or delaying closure discards a previous grab anchor',()=>{
  const {events,update}=setup();
  const sample=(palm,aim,folded)=>({x:palm,y:.5,aim:{x:aim,y:.4},pinch:.8,folded});
  update([sample(.3,.3,0)],0);
  update([sample(.47,.5,4)],33);
  update([sample(.47,.5,0)],66);
  update([sample(.47,.62,2)],166);
  update([sample(.47,.62,4)],280);
  assert.deepEqual(events.filter(e=>e[0]==='pinch').map(e=>e[2]),[.5,.62]);
});
