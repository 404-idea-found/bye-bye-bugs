import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssistance} from '../assistance.js';
import {createTracker,measure} from '../camera.js';
import {crossed,impact,calls} from '../feedback.js';

function play() {
  const hints=[];
  const help=createAssistance(h=>hints.push(h));
  const powers={net:null,freeze:null,swarm:null};
  const stats={caught:0,mosquito:0,score:0};
  const tick=t=>help.tick(t,stats,powers,[],600,400,2000,60);
  const attempts=t=>[t-9,t-7,t-5,t-2,t].forEach(help.attempt);
  return {hints,help,powers,stats,tick,attempts};
}
test('Only active missed attempts trigger a suggestion, never activate the power',()=>{
  const {hints,tick,attempts,powers,help}=play();
  tick(10);
  attempts(10);tick(9.99);
  assert.deepEqual(hints,[]);
  tick(10);tick(11);
  assert.deepEqual(hints,['freeze']);
  assert.equal(powers.freeze,null);
  help.caught(11);tick(12);
  assert.deepEqual(hints,['freeze',null]);
  attempts(20);tick(20);
  assert.equal(hints.length,2);
  attempts(30);tick(30);
  assert.equal(hints.at(-1),'net');
  help.interrupt();tick(42);
  assert.equal(hints.at(-1),null);
});
test('Locked, used and stale suggestions are excluded, including late in the round',()=>{
  const {hints,tick,attempts,powers,help,stats}=play();
  attempts(40);powers.freeze=42;tick(40);
  powers.net=false;tick(43);
  attempts(44);tick(44);
  assert.deepEqual(hints,[]);
  stats.score=800;stats.caught=6;stats.mosquito=4;
  for(const t of [45,46,47,48])help.caught(t);
  help.attempt(48);tick(48);
  assert.deepEqual(hints,['swarm']);
  tick(52.1);assert.equal(hints.at(-1),null);
});
test('Sustained low catches favor Net, late and far behind suggests unused Freeze',()=>{
  const first=play(), late=play();
  first.stats.caught=late.stats.caught=1;
  first.attempts(17);first.tick(17);
  late.attempts(40);late.tick(40);
  assert.deepEqual(first.hints,['net']);assert.deepEqual(late.hints,['freeze']);
});
test('Only highest combo milestone in a batch, including after a reset',()=>{
  assert.deepEqual([5,10,15,25,35,50].map(n=>calls[crossed(n-1,n)]),
    ['nice','amazing','fire','unstoppable','insane','legendary']);
  assert.equal(crossed(4,10),1);assert.equal(crossed(5,6),-1);
  assert.equal(crossed(31,1),-1);assert.equal(crossed(2,3),-1);
});
test('Impact marks respond to quality, species and reduced motion',()=>{
  const bug={kind:'roach',x:200,y:250,r:60};
  const normal=impact(bug,{intensity:1});
  const fly=impact({...bug,kind:'mosquito'},{intensity:1,quality:'low'});
  assert.equal(fly.fly,true);assert.equal(normal.fly,false);
  assert.ok(fly.pieces.length<normal.pieces.length);
  assert.equal(fly.pieces.filter(p=>p.fragment).length,2);
  assert.equal(impact(bug,{reduced:true}).pieces.length,0);
});
function hand(scale,ratio) {
  const points=Array.from({length:21},()=>({x:.50,y:.72-.18*scale}));
  points[0].y=.72;points[4].x-=.22*scale;
  for(const i of [8,12,16,20]){
    points[i-2].y=.72-.24*scale;points[i].y=.72-.24*scale*ratio;
  }
  return {...measure(points),points};
}
test('Open, close, hold, rearm, tracking gaps and sensitivity across three hand sizes',()=>{
  for(const scale of [.5,1,1.25]){
    let hits=0;
    const h=createTracker({move:()=>true,pinch:()=>{hits++;return true},lost(){}},0);
    const send=(at,q)=>h.update([hand(scale,q)],at);
    send(0,1.5);send(33,1.06);assert.equal(hits,0);
    h.setSensitivity(.5);
    send(66,1.5);send(99,1.06);send(132,.8);assert.equal(hits,1);
    send(165,1.5);send(198,.87);assert.equal(hits,2);
    h.update([],221);send(254,.8);send(287,1.5);
    send(500,.8);send(533,.8);assert.equal(hits,2);
    h.setSensitivity(1);send(566,1.5);send(599,1.1);assert.equal(hits,3);
  }
});
